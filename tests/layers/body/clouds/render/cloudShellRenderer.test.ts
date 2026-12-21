import { describe, it, expect, vi } from 'vitest';
import { withCompiledPipelines } from '../../../../helpers/gpu/withCompiledPipelines';
import { descriptorOf, fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createCloudShellRenderer } from '../../../../../src/layers/body/clouds/render/cloudShellRenderer';
import { CLOUD_SHELL_UNIFORM_FLOATS } from '../../../../../src/layers/body/clouds/render/packCloudShellUniforms';

/**
 * The shell is a CLOSED sphere: `cullMode: 'back'` culls every triangle once the camera moves
 * inside it, with no fallback (spec §5c). Pinned: a second, front-cull pipeline sharing every other
 * pipeline state, selected by `draw`'s `inside` argument (the discriminant shape of
 * `atmosphereShellRenderer`'s inside/outside pair).
 */

const isShell = (d: GPURenderPipelineDescriptor) => d.label?.startsWith('cloudShell-pipeline');

async function build() {
  const device = fakeGpuDevice();
  const createTexture = vi.spyOn(device, 'createTexture');
  const renderer = await withCompiledPipelines(
    device,
    createCloudShellRenderer(device, 'rgba16float', 'depth32float', true),
  );
  return { device, createTexture, renderer };
}

describe('createCloudShellRenderer — outside/inside pipeline pair', () => {
  it('builds two shell pipelines identical except cullMode', async () => {
    const { device } = await build();
    const renderPipelines = device.calls.createRenderPipelineAsync.filter(isShell);
    expect(renderPipelines).toHaveLength(2);
    const [outside, inside] = renderPipelines as [
      GPURenderPipelineDescriptor,
      GPURenderPipelineDescriptor,
    ];
    expect(inside.vertex).toEqual(outside.vertex);
    expect(inside.fragment).toEqual(outside.fragment);
    expect(inside.depthStencil).toEqual(outside.depthStencil);
    expect(
      descriptorOf<GPUPipelineLayoutDescriptor>(inside.layout as object).bindGroupLayouts,
    ).toEqual(descriptorOf<GPUPipelineLayoutDescriptor>(outside.layout as object).bindGroupLayouts);
    expect(outside.primitive!.cullMode).toBe('back');
    expect(inside.primitive!.cullMode).toBe('front');
  });

  // A capture face mirrors winding, so the outside wall then needs the front cull.
  it('draws front-cull inside and back-cull outside, swapped in a mirrored view', async () => {
    const { device, renderer } = await build();
    const cullModeOf = (p: unknown): GPUCullMode | undefined =>
      descriptorOf<GPURenderPipelineDescriptor>(p as object).primitive?.cullMode;
    const { pass, commands } = fakeRenderPass(device);

    renderer.draw(pass, new Float32Array(CLOUD_SHELL_UNIFORM_FLOATS), false, false);
    renderer.draw(pass, new Float32Array(CLOUD_SHELL_UNIFORM_FLOATS), true, false);
    renderer.draw(pass, new Float32Array(CLOUD_SHELL_UNIFORM_FLOATS), false, true);
    renderer.draw(pass, new Float32Array(CLOUD_SHELL_UNIFORM_FLOATS), true, true);

    const culls = commandsNamed(commands, 'setPipeline').map((c) => cullModeOf(c.args[0]));
    expect(culls).toEqual(['back', 'front', 'front', 'back']);
  });

  // The shell's map is a second full copy of Earth's clouds; release must free it
  // while keeping a transparent stand-in bound.
  it('clearTexture destroys the map and rebinds the transparent placeholder', async () => {
    const { device, createTexture, renderer } = await build();
    await renderer.setTexture({ width: 4, height: 2 } as unknown as ImageBitmap);
    const placeholder = createTexture.mock.results[0]!.value;
    const map = createTexture.mock.results.at(-1)!.value;
    const placeholderDestroy = vi.spyOn(placeholder, 'destroy');
    const placeholderView = vi.spyOn(placeholder, 'createView');
    const mapDestroy = vi.spyOn(map, 'destroy');

    renderer.clearTexture();

    expect(mapDestroy).toHaveBeenCalledOnce();
    expect(placeholderDestroy).not.toHaveBeenCalled();
    const lastEntries = Array.from(device.calls.createBindGroup.at(-1)!.entries);
    expect(lastEntries.find((e) => e.binding === 2)!.resource).toBe(
      placeholderView.mock.results.at(-1)!.value,
    );
  });
});
