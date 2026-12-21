import { describe, it, expect, vi } from 'vitest';
import type { AtmosphereUniformValues } from '../../../../../src/layers/body/atmosphere/@types/AtmosphereUniformValues';
import type { SkyViewParamValues } from '../../../../../src/layers/body/atmosphere/@types/SkyViewParamValues';
import {
  descriptorOf,
  fakeGpuDevice,
  type FakePassCommand,
} from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeComputePass, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { FOREGROUND_DEPTH_FORMAT } from '../../../../../src/data/renderTargetFormats';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { ready } from '../../../../../src/services/gpu/ready';
import { createAtmosphereRenderer } from '../../../../../src/layers/body/atmosphere/render/atmosphereRenderer';
import { drawAtmosphereShell } from '../../../../../src/layers/body/atmosphere/render/draw/drawAtmosphereShell';
import { drawAerialPerspective } from '../../../../../src/layers/body/atmosphere/render/draw/drawAerialPerspective';
import { dispatchSkyView } from '../../../../../src/layers/body/atmosphere/render/dispatch/dispatchSkyView';
import { dispatchAerialBake } from '../../../../../src/layers/body/atmosphere/render/dispatch/dispatchAerialBake';
import { ensureAtmosphereBaked } from '../../../../../src/layers/body/atmosphere/render/encode/ensureAtmosphereBaked';
import { resizeSkyViewLuts } from '../../../../../src/layers/body/atmosphere/utils/resizeSkyViewLuts';
import { writeAerialPerspectiveUniforms } from '../../../../../src/layers/body/atmosphere/utils/writeAerialPerspectiveUniforms';
import { FROXEL_DIMS } from '../../../../../src/layers/body/atmosphere/data/froxelVolume';
import type { AtmosphereShellDepth } from '../../../../../src/layers/body/atmosphere/@types/AtmosphereShellDepth';

/**
 * The shell draws its geometry TWICE (MULTIPLY then ADD) because per-channel
 * extinction does not fit one alpha channel. Nothing in the type system pins the
 * two passes together, so these tests pin the failures that are silent and
 * visual: a collapse back to one blend, divergent depth/cull state (the two
 * passes stop covering the same pixels, so the limb double-counts or drops), an
 * entry point the shader does not declare, and the draw order (ADD first would
 * attenuate this body's own in-scatter by its own transmittance). The aerial
 * apply rides the same renderer: its bake owns the frame's single write of the
 * shell uniform record and the apply unprojects with it.
 */

const DUAL_SOURCE = ['dual-source-blending'];
const UNIFORMS: AtmosphereUniformValues = {
  mvp: new Float32Array(16),
  sunDirLocal: [0, 0, 1],
  bottomRadius: 0.5,
  camPosLocal: [0, 0, 2],
  daylight: 1,
  exposure: 1,
  ringInnerRatio: 0,
  ringOuterRatio: 0,
  froxelSliceKm: 1,
  invMvp: new Float32Array(16),
};
/** `bake.wesl`'s `@workgroup_size(8, 8, 1)`, restated as the test's own truth. */
const BAKE_WORKGROUP_SIZE = 8;

/** `texturesByLabel` is latest-write-wins: it grabs the texture a label resolved to before vs. after a resize. */
async function build(features: readonly string[] = []) {
  const device = fakeGpuDevice();
  for (const feature of features) (device.features as Set<string>).add(feature);
  const createTexture = vi.spyOn(device, 'createTexture');
  const created = createAtmosphereRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(created.pipelines).filter((spec) => spec !== undefined));
  const renderer = ready(device, created)!;
  ensureAtmosphereBaked(device.createCommandEncoder(), renderer, 'earth');
  const renderPipelines = device.calls.createRenderPipelineAsync;
  const shaderCode = device.calls.createShaderModule.map((m) => m.code);
  const bindGroupLabels = () => device.calls.createBindGroup.map((d) => d.label ?? '');
  const textureLabelled = (label: string): GPUTexture =>
    createTexture.mock.results
      .map((r) => r.value)
      .reverse()
      .find((t: GPUTexture) => t.label === label)!;
  return { device, renderer, renderPipelines, shaderCode, bindGroupLabels, textureLabelled };
}

const pipelineDescriptor = (p: object) => descriptorOf<GPURenderPipelineDescriptor>(p);

const SCENE_DEPTH_VIEW = { label: 'foreground-depth' } as unknown as GPUTextureView;

/** The sampled-depth record a shell draw takes. A null frame is the
 *  far-placeholder case, which is what every draw below is. */
function shellDepth(view: GPUTextureView = SCENE_DEPTH_VIEW): AtmosphereShellDepth {
  return { frame: null, view, viewportPx: [1280, 720], kmToLocal: 1 / 6471 };
}

/** Classify a shell pipeline by what its colour blend DOES, not by its label —
 *  `dst *= src` is the multiply pass, `dst += src` the add pass. */
function blendRole(desc: GPURenderPipelineDescriptor): string {
  const target = Array.from(desc.fragment!.targets!)[0]!;
  const color = target.blend!.color;
  if (color.srcFactor === 'zero' && color.dstFactor === 'src') return 'multiply';
  if (color.srcFactor === 'one' && color.dstFactor === 'one') return 'add';
  return `other(${color.srcFactor}/${color.dstFactor})`;
}

describe('createAtmosphereRenderer — the MULTIPLY/ADD pair', () => {
  it('builds one multiplicative and one additive shell pipeline', async () => {
    const { renderPipelines } = await build();
    // The three LUT bakes are compute pipelines, so every render
    // pipeline here is a shell pass: the outside pair, the probe-shell pair, the aerial
    // pair, the probe-sky pair.
    expect(renderPipelines.map(blendRole)).toEqual([
      'multiply',
      'add',
      'multiply',
      'add',
      'multiply',
      'add',
      'multiply',
      'add',
    ]);
  });

  it('gives both probe pairs the depth format a probe face attaches', async () => {
    // A probe face's body step attaches the probe depth; a pipeline naming no depth
    // format is rejected there, and the atmosphere that face should hold is silently missing.
    const probe = await (
      await build()
    ).renderPipelines.filter((desc) => desc.label?.includes('probe'));
    expect(probe).toHaveLength(4);
    for (const desc of probe) {
      expect(desc.depthStencil?.format).toBe(FOREGROUND_DEPTH_FORMAT);
      expect(desc.depthStencil?.depthWriteEnabled).toBe(false);
    }
  });

  it('declares no depth state on either shell pass — the step attaches none', async () => {
    // The shell's step SAMPLES `foreground:0`'s depth, so its pass has no depth
    // attachment, and WebGPU rejects a pipeline that names a depth format there.
    // Headless-only: on hardware this surfaces as a dropped draw, not an error
    // anything in this suite would see.
    const [multiply, add] = (await (
      await build()
    ).renderPipelines) as [GPURenderPipelineDescriptor, GPURenderPipelineDescriptor];
    expect(multiply.depthStencil).toBeUndefined();
    expect(add.depthStencil).toBeUndefined();
  });

  it('gives both shell passes identical depth, primitive and vertex state', async () => {
    const { renderPipelines } = await build();
    const [multiply, add] = renderPipelines as [
      GPURenderPipelineDescriptor,
      GPURenderPipelineDescriptor,
    ];
    expect(add.depthStencil).toEqual(multiply.depthStencil);
    expect(add.primitive).toEqual(multiply.primitive);
    expect(add.vertex).toEqual(multiply.vertex);
    expect(
      descriptorOf<GPUPipelineLayoutDescriptor>(add.layout as object).bindGroupLayouts,
    ).toEqual(
      descriptorOf<GPUPipelineLayoutDescriptor>(multiply.layout as object).bindGroupLayouts,
    );
    expect(add.fragment!.entryPoint).not.toBe(multiply.fragment!.entryPoint);
  });

  it('names entry points the linked WESL modules actually declare', async () => {
    // The TS `entryPoint` string and the `fn` name in the .wesl are a cross-file
    // contract with no compiler check; a rename on one side fails only when the
    // browser builds the pipeline.
    for (const features of [[], DUAL_SOURCE]) {
      const { renderPipelines, shaderCode } = await build(features);
      const linked = shaderCode.join('\n');
      for (const desc of renderPipelines) {
        for (const entryPoint of [desc.vertex.entryPoint, desc.fragment!.entryPoint]) {
          expect(linked).toMatch(new RegExp(`fn\\s+${entryPoint!}\\s*\\(`));
        }
      }
    }
  });

  it('draws the geometry twice, MULTIPLY before ADD', async () => {
    const { device, renderer } = await build();
    const { pass, commands } = fakeRenderPass(device);

    drawAtmosphereShell(pass, renderer, 'earth', UNIFORMS, shellDepth());

    const order = commands.flatMap((c: FakePassCommand) =>
      c.method === 'setPipeline'
        ? [blendRole(pipelineDescriptor(c.args[0] as object))]
        : c.method === 'drawIndexed'
          ? ['draw']
          : [],
    );
    expect(order).toEqual(['multiply', 'draw', 'add', 'draw']);
  });

  it('draws the geometry once where the device blends two sources', async () => {
    // One draw must leave what the pair leaves: `dst = emission + dst * transmit`, alpha too.
    // The pair staying in the draw list would apply the atmosphere twice.
    const { device, renderer } = await build(DUAL_SOURCE);
    const { pass, commands } = fakeRenderPass(device);

    drawAtmosphereShell(pass, renderer, 'earth', UNIFORMS, shellDepth());

    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(1);
    const drawn = commandsNamed(commands, 'setPipeline').map((c) =>
      pipelineDescriptor(c.args[0] as object),
    );
    expect(drawn).toHaveLength(1);
    const blend = Array.from(drawn[0]!.fragment!.targets!)[0]!.blend!;
    expect(blend.color).toMatchObject({ srcFactor: 'one', dstFactor: 'src1' });
    expect(blend.alpha).toMatchObject({ srcFactor: 'one', dstFactor: 'src1-alpha' });
    expect(drawn[0]!.depthStencil).toBeUndefined();
  });

  it('rebuilds the bind group only when the sampled depth view changes', async () => {
    // `depthViewOf` hands back a NEW view once the target reallocates; a cached group would keep
    // pointing at the destroyed texture (on iOS, a silently dropped frame). Rebuilding every draw would
    // be a needless per-frame allocation.
    const { device, renderer, bindGroupLabels } = await build();
    const shellRenderPass = () => fakeRenderPass(device).pass;
    const uniforms = UNIFORMS;
    drawAtmosphereShell(shellRenderPass(), renderer, 'earth', uniforms, shellDepth());
    const afterFirst = bindGroupLabels().length;

    drawAtmosphereShell(shellRenderPass(), renderer, 'earth', uniforms, shellDepth());
    expect(bindGroupLabels().length).toBe(afterFirst);

    const resized = { label: 'foreground-depth-resized' } as unknown as GPUTextureView;
    drawAtmosphereShell(shellRenderPass(), renderer, 'earth', uniforms, shellDepth(resized));
    expect(bindGroupLabels().slice(afterFirst)).toEqual(['atmosphere/shell/vertex.wesl@group0']);
  });
});

describe('reconcile — tier-switchable sky-view LUT size', () => {
  it('is a no-op when the size matches what is already built (the every-frame common case)', async () => {
    const { renderer, textureLabelled, bindGroupLabels } = await build();
    const before = textureLabelled('atmosphere.bodies[earth].skyViewLut');
    const bindGroupsBefore = bindGroupLabels().length;

    resizeSkyViewLuts(renderer, [192, 108]);

    expect(textureLabelled('atmosphere.bodies[earth].skyViewLut')).toBe(before);
    expect(bindGroupLabels().length).toBe(bindGroupsBefore);
  });

  it('recreates the sky-view LUT, and the next draws bind groups over the new one, the aerial apply included', async () => {
    const { device, renderer, textureLabelled, bindGroupLabels } = await build();
    const shellRenderPass = () => fakeRenderPass(device).pass;
    const aerialRenderPass = shellRenderPass;
    const before = textureLabelled('atmosphere.bodies[earth].skyViewLut');
    const beforeDestroy = vi.spyOn(before, 'destroy');
    const depthView = { label: 'depth' } as unknown as GPUTextureView;
    drawAerialPerspective(aerialRenderPass(), renderer, 'earth', depthView);
    drawAtmosphereShell(shellRenderPass(), renderer, 'earth', UNIFORMS, shellDepth());
    const bindGroupsBefore = bindGroupLabels().length;

    resizeSkyViewLuts(renderer, [64, 36]);

    expect(beforeDestroy).toHaveBeenCalledTimes(1);
    const after = textureLabelled('atmosphere.bodies[earth].skyViewLut');
    expect(after).not.toBe(before);
    // The shell and the aerial apply sample the resized texture; their groups are keyed on it, so
    // the next draw with the SAME depth view rebuilds them and only the resize can be why.
    drawAtmosphereShell(shellRenderPass(), renderer, 'earth', UNIFORMS, shellDepth());
    drawAerialPerspective(aerialRenderPass(), renderer, 'earth', depthView);
    expect(bindGroupLabels().slice(bindGroupsBefore)).toEqual([
      'atmosphere/shell/vertex.wesl@group0',
      'atmosphere/aerialPerspective/fragment.wesl@group0',
    ]);
  });
});

/** The LUT is a pure function of its texture and its 16-byte record (the scattering
 *  params and the two startup LUTs never change), so a matching record re-bakes the
 *  table the texture already holds. */
describe('dispatchSkyView — re-bake only a stale LUT', () => {
  const STILL: SkyViewParamValues = {
    viewHeightKm: 6400,
    sunZenithCos: 0.25,
    twilightSoftness: 0.1,
    twilightIntensity: 1,
  };
  const withSunZenith = (cos: number): SkyViewParamValues => ({ ...STILL, sunZenithCos: cos });

  it('skips while the params are identical, and re-bakes once view height moves', async () => {
    const { device, renderer } = await build();
    const { pass: gpuPass, commands } = fakeComputePass(device);
    const dispatches = () => commandsNamed(commands, 'dispatchWorkgroups').length;

    dispatchSkyView(gpuPass, renderer, 'earth', STILL);
    dispatchSkyView(gpuPass, renderer, 'earth', { ...STILL });
    expect(dispatches()).toBe(1);

    dispatchSkyView(gpuPass, renderer, 'earth', { ...STILL, viewHeightKm: 6400.001 });
    expect(dispatches()).toBe(2);
  });

  it('tolerates sun-zenith drift below 1e-3, measured from the last bake, not the last frame', async () => {
    const { device, renderer } = await build();
    const { pass: gpuPass, commands } = fakeComputePass(device);
    const dispatches = () => commandsNamed(commands, 'dispatchWorkgroups').length;

    dispatchSkyView(gpuPass, renderer, 'earth', withSunZenith(0.25));
    dispatchSkyView(gpuPass, renderer, 'earth', withSunZenith(0.25 + 0.6e-3));
    expect(dispatches()).toBe(1);

    // Each step is sub-epsilon, but the drift since the bake is not.
    dispatchSkyView(gpuPass, renderer, 'earth', withSunZenith(0.25 + 1.2e-3));
    expect(dispatches()).toBe(2);
  });

  it('re-bakes a recreated LUT even when the record is unchanged', async () => {
    const { device, renderer } = await build();
    const { pass: gpuPass, commands } = fakeComputePass(device);
    const dispatches = () => commandsNamed(commands, 'dispatchWorkgroups').length;
    dispatchSkyView(gpuPass, renderer, 'earth', STILL);
    resizeSkyViewLuts(renderer, [64, 36]);
    dispatchSkyView(gpuPass, renderer, 'earth', STILL);
    expect(dispatches()).toBe(2);
  });

  it('keeps one record per body, so a body baking the same record still gets its own table', async () => {
    const { device, renderer } = await build();
    const { pass: gpuPass, commands } = fakeComputePass(device);
    const dispatches = () => commandsNamed(commands, 'dispatchWorkgroups').length;
    dispatchSkyView(gpuPass, renderer, 'earth', STILL);
    ensureAtmosphereBaked(device.createCommandEncoder(), renderer, 'mars');
    dispatchSkyView(gpuPass, renderer, 'mars', STILL);
    dispatchSkyView(gpuPass, renderer, 'earth', STILL);
    expect(dispatches()).toBe(2);
  });
});

/** Classify an apply pipeline by what its colour blend DOES, not by its label. */
function applyRole(desc: GPURenderPipelineDescriptor): string {
  const color = Array.from(desc.fragment!.targets!)[0]!.blend!.color;
  if (color.srcFactor === 'zero' && color.dstFactor === 'src') return 'multiply';
  if (color.srcFactor === 'one' && color.dstFactor === 'one') return 'add';
  return `other(${color.srcFactor}/${color.dstFactor})`;
}

const orderOf = (commands: readonly FakePassCommand[]): string[] =>
  commands.flatMap((c) =>
    c.method === 'setPipeline'
      ? [applyRole(pipelineDescriptor(c.args[0] as object))]
      : c.method === 'draw'
        ? ['draw']
        : [],
  );

describe('aerial perspective — bake and apply share one uniform write', () => {
  it('allocates one 3D volume pair at FROXEL_DIMS, never one per body', async () => {
    const { device, renderer } = await build();
    ensureAtmosphereBaked(device.createCommandEncoder(), renderer, 'mars');
    const volumes = device.calls.createTexture.filter((desc) => desc.dimension === '3d');
    expect(volumes).toHaveLength(2);
    expect(Array.from(volumes[0]!.size as number[])).toEqual([
      FROXEL_DIMS.x,
      FROXEL_DIMS.y,
      FROXEL_DIMS.z,
    ]);
  });

  it('writes the shell uniform record once; the bake dispatches FROXEL_DIMS / 8 workgroups and writes nothing', async () => {
    // z is `bake.wesl`'s own slice loop, so the grid covers (x, y) only.
    const { device, renderer } = await build();
    const { pass, commands } = fakeComputePass(device);
    const before = device.calls.writeBuffer.length;

    writeAerialPerspectiveUniforms(renderer, 'earth', UNIFORMS);
    dispatchAerialBake(pass, renderer, 'earth');

    const writes = device.calls.writeBuffer.slice(before);
    expect(writes).toHaveLength(1);
    expect(writes[0]!.buffer).toBe(renderer.resources.bodies.cache.get('earth')!.shell);
    expect(commandsNamed(commands, 'dispatchWorkgroups').map((c) => c.args)).toEqual([
      [FROXEL_DIMS.x / BAKE_WORKGROUP_SIZE, FROXEL_DIMS.y / BAKE_WORKGROUP_SIZE, 1],
    ]);
  });

  it('the apply writes no buffer, and draws MULTIPLY before ADD', async () => {
    // A second write between the bake and the apply would unproject from a camera the volume never saw.
    const { device, renderer } = await build();
    const { pass, commands } = fakeRenderPass(device);
    const before = device.calls.writeBuffer.length;

    drawAerialPerspective(pass, renderer, 'earth', {} as GPUTextureView);

    expect(device.calls.writeBuffer.length).toBe(before);
    expect(orderOf(commands)).toEqual(['multiply', 'draw', 'add', 'draw']);
  });

  it('the apply draws once where the device blends two sources', async () => {
    const { device, renderer } = await build(DUAL_SOURCE);
    const { pass, commands } = fakeRenderPass(device);

    drawAerialPerspective(pass, renderer, 'earth', {} as GPUTextureView);

    expect(orderOf(commands)).toEqual(['other(one/src1)', 'draw']);
  });
});
