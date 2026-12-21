/**
 * domeResampleRenderer — structural tests against the fake GPUDevice, plus the real `?static` imports
 * so weslStaticPlugin's link of `domeResample/vertex.wesl`, `fragment.wesl` and
 * `fragmentOcclusion.wesl` (and through them `fisheye.wesl`) runs under Vitest.
 */

import { describe, it, expect } from 'vitest';
import { descriptorOf, fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { drawDomeResample } from '../../../../../../src/services/gpu/renderers/domeResample/render/draw/drawDomeResample';
import { drawDomeOcclusionResample } from '../../../../../../src/services/gpu/renderers/domeResample/render/draw/drawDomeOcclusionResample';
import { ready } from '../../../../../../src/services/gpu/ready';
import { createDomeResampleRenderer } from '../../../../../../src/services/gpu/renderers/domeResample/render/domeResampleRenderer';
import fsOcclusionCode from '../../../../../../src/services/gpu/shaders/domeResample/fragmentOcclusion.wesl?static';

async function setup() {
  const device = fakeGpuDevice();
  const renderer = createDomeResampleRenderer(device, {
    targetFormat: 'rgba16float',
    occlusionFormat: 'rg32float',
  });
  await compiled(device, ...Object.values(renderer.pipelines));
  const dome = ready(device, renderer)!;
  const pass = () => device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
  return { device, dome, pass };
}

describe('createDomeResampleRenderer', () => {
  it('rebuilds its bind group per draw around the given dome-cube view', async () => {
    const { device, dome, pass } = await setup();
    const facesA = { __view: 'a' } as unknown as GPUTextureView;
    const facesB = { __view: 'b' } as unknown as GPUTextureView;

    drawDomeResample(pass(), dome, facesA);
    drawDomeResample(pass(), dome, facesB);

    const facesOf = (desc: GPUBindGroupDescriptor) =>
      Array.from(desc.entries).find((e) => e.binding === 0)!.resource;
    expect(device.calls.createBindGroup.map(facesOf)).toEqual([facesA, facesB]);
    expect(device.calls.passes[0]!.commands.map((c) => c.method)).toEqual([
      'setPipeline',
      'setBindGroup',
      'draw',
    ]);
  });

  it('resamples the masks through their own pipeline, around the given view', async () => {
    const { device, dome, pass } = await setup();
    const faceMasks = { __view: 'masks' } as unknown as GPUTextureView;
    drawDomeOcclusionResample(pass(), dome, faceMasks);

    // The colour pipeline writes rgba16float: bound to the mask target it fails validation.
    const setPipeline = device.calls.passes[0]!.commands[0]!;
    expect(descriptorOf<GPURenderPipelineDescriptor>(setPipeline.args[0] as object).label).toBe(
      'domeResample-occlusion-pipeline',
    );
    expect(Array.from(device.calls.createBindGroup[0]!.entries).map((e) => e.resource)).toEqual([
      faceMasks,
    ]);
  });

  it('the mask resample takes a single texel', () => {
    // rg32float is unfilterable: a `textureSample` here fails validation on a device only.
    expect(fsOcclusionCode.code).toContain('textureLoad');
    expect(fsOcclusionCode.code).not.toContain('textureSample');
  });
});
