import { describe, it, expect, vi } from 'vitest';
import {
  descriptorOf,
  fakeGpuDevice,
  type FakePassCommand,
} from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeComputePass, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { withCompiledPipelines } from '../../../../helpers/gpu/withCompiledPipelines';
import { createAerialPerspectiveRenderer } from '../../../../../src/layers/body/atmosphere/render/aerialPerspectiveRenderer';
import { FROXEL_DIMS } from '../../../../../src/layers/body/atmosphere/data/froxelVolume';
import { ATMOSPHERE_UNIFORM_FLOATS } from '../../../../../src/layers/body/atmosphere/render/packAtmosphereUniforms';

/**
 * The bake/apply split is a cross-file contract nothing type-checks: the bake
 * owns the frame's single write of the shell uniform record and the apply
 * unprojects with it, so a second write between them (or a lost one) points the
 * two at different cameras. Pinned here with the volume allocation — one pair
 * for the renderer, not one per body — and the `rebind` the tier switch needs.
 */

/** `bake.wesl`'s `@workgroup_size(8, 8, 1)`, restated as the test's own truth. */
const BAKE_WORKGROUP_SIZE = 8;

function bundle() {
  const texture = () => ({ createView: vi.fn(() => ({})) }) as unknown as GPUTexture;
  return {
    scatteringBuffer: {} as GPUBuffer,
    skyViewParamsBuffer: {} as GPUBuffer,
    shellUniformBuffer: {} as GPUBuffer,
    transmittanceTex: texture(),
    multiScatterTex: texture(),
    skyViewTex: texture(),
  };
}

async function build(bodyIds: readonly string[] = ['earth'], features: readonly string[] = []) {
  const device = fakeGpuDevice();
  for (const feature of features) (device.features as Set<string>).add(feature);
  const bodies = new Map(bodyIds.map((id) => [id, bundle()]));
  const renderer = await withCompiledPipelines(
    device,
    createAerialPerspectiveRenderer(
      device,
      'rgba16float',
      {} as GPUSampler,
      {} as GPUTextureView,
      bodies,
    ),
  );
  return { device, renderer, bodies };
}

/** Classify an apply pipeline by what its colour blend DOES, not by its label. */
function blendRole(desc: GPURenderPipelineDescriptor): string {
  const color = Array.from(desc.fragment!.targets!)[0]!.blend!.color;
  if (color.srcFactor === 'zero' && color.dstFactor === 'src') return 'multiply';
  if (color.srcFactor === 'one' && color.dstFactor === 'one') return 'add';
  return `other(${color.srcFactor}/${color.dstFactor})`;
}

/** The draw order a pass recorded: each pipeline by its blend role, each draw as 'draw'. */
function orderOf(commands: readonly FakePassCommand[]): string[] {
  return commands.flatMap((c) =>
    c.method === 'setPipeline'
      ? [blendRole(descriptorOf<GPURenderPipelineDescriptor>(c.args[0] as object))]
      : c.method === 'draw'
        ? ['draw']
        : [],
  );
}

describe('createAerialPerspectiveRenderer — the froxel volumes', () => {
  it('allocates one 3D volume pair at FROXEL_DIMS, never one per body', async () => {
    // The volume is keyed on the CAMERA's screen rays and the camera is inside
    // at most one atmosphere, so a per-body pair is ~512 KiB of waste each.
    const { device } = await build(['earth', 'mars']);
    const volumes = device.calls.createTexture.filter((desc) => desc.dimension === '3d');
    expect(volumes).toHaveLength(2);
    for (const desc of volumes) {
      expect(Array.from(desc.size as number[])).toEqual([
        FROXEL_DIMS.x,
        FROXEL_DIMS.y,
        FROXEL_DIMS.z,
      ]);
    }
  });
});

describe('createAerialPerspectiveRenderer — bake and apply share one uniform write', () => {
  it('writeUniforms writes the shell uniform record once; bake dispatches FROXEL_DIMS / 8 workgroups and writes nothing', async () => {
    // z is `bake.wesl`'s own slice loop, so the grid covers (x, y) only —
    // dispatching the depth too would re-march every column 64 times.
    const { device, renderer, bodies } = await build();
    const { pass, commands } = fakeComputePass(device);
    const uniforms = new Float32Array(ATMOSPHERE_UNIFORM_FLOATS);

    renderer.writeUniforms('earth', uniforms);
    renderer.bake(pass, 'earth');

    expect(device.calls.writeBuffer).toHaveLength(1);
    expect(device.calls.writeBuffer[0]).toEqual({
      buffer: bodies.get('earth')!.shellUniformBuffer,
      offset: 0,
      data: uniforms,
    });
    expect(commandsNamed(commands, 'dispatchWorkgroups').map((c) => c.args)).toEqual([
      [FROXEL_DIMS.x / BAKE_WORKGROUP_SIZE, FROXEL_DIMS.y / BAKE_WORKGROUP_SIZE, 1],
    ]);
  });

  it('draw writes no buffer', async () => {
    // A second write of the same record between the bake and the apply would
    // unproject the apply's rays from a camera the volume never saw.
    const { device, renderer } = await build();
    const { pass } = fakeRenderPass(device);

    renderer.draw(pass, 'earth', {} as GPUTextureView);

    expect(device.calls.writeBuffer).toHaveLength(0);
  });

  it('draws twice, MULTIPLY before ADD', async () => {
    const { device, renderer } = await build();
    const { pass, commands } = fakeRenderPass(device);

    renderer.draw(pass, 'earth', {} as GPUTextureView);

    expect(orderOf(commands)).toEqual(['multiply', 'draw', 'add', 'draw']);
  });

  it('draws once where the device blends two sources', async () => {
    // The pair staying in the draw list would fog the frame twice.
    const { device, renderer } = await build(['earth'], ['dual-source-blending']);
    const { pass, commands } = fakeRenderPass(device);

    renderer.draw(pass, 'earth', {} as GPUTextureView);

    expect(orderOf(commands)).toEqual(['other(one/src1)', 'draw']);
  });

  it('rebuilds the apply bind group only when the depth view changes identity', async () => {
    // `depthViewOf('foreground:0')` hands back a NEW view once `reconcile`
    // reallocates the row; a group cached over the destroyed texture is a
    // validation error, and on iOS a silently dropped frame.
    const { device, renderer } = await build();
    const bindGroups = device.calls.createBindGroup;
    const { pass } = fakeRenderPass(device);
    const first = {} as GPUTextureView;
    const before = bindGroups.length;

    renderer.draw(pass, 'earth', first);
    renderer.draw(pass, 'earth', first);
    expect(bindGroups.length).toBe(before + 1);

    renderer.draw(pass, 'earth', {} as GPUTextureView);
    expect(bindGroups.length).toBe(before + 2);
  });
});

describe('rebind', () => {
  it('binds the replacement sky-view view on the next apply draw', async () => {
    // `reconcile` DESTROYS `skyViewTex`; an apply group still holding a view of it binds a destroyed
    // texture. Binding 2 is that view.
    const { device, renderer } = await build();
    const replacementView = {} as GPUTextureView;
    const replacement = {
      ...bundle(),
      skyViewTex: { createView: () => replacementView } as unknown as GPUTexture,
    };

    renderer.rebind('earth', replacement);
    renderer.draw(fakeRenderPass(device).pass, 'earth', {} as GPUTextureView);

    const applied = device.calls.createBindGroup
      .filter((desc) => desc.label === 'atmosphere-aerial-bg-earth')
      .at(-1)!;
    const skyView = Array.from(applied.entries).find((entry) => entry.binding === 2)!;
    expect(skyView.resource).toBe(replacementView);
  });
});
