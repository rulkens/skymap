/**
 * The upsample renderers (additive, and the star aggregate's twin) on the fake GPUDevice.
 * Pinned: the blend is additive on colour AND alpha (the blit must ADD into HDR, not
 * overwrite), the sampler is linear (the free bilinear upscale), and each draw's bind group
 * wraps the view handed to THAT draw (a cached group would bind a view a reconcile replaced).
 */

import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { createAdditiveUpsampleRenderer } from '../../../../../../src/services/gpu/renderers/upsample/render/additiveUpsampleRenderer';
import { drawUpsample } from '../../../../../../src/services/gpu/renderers/upsample/render/draw/drawUpsample';
import { createStarAggregateUpsampleRenderer } from '../../../../../../src/layers/starCatalog/survey/render/starAggregateUpsampleRenderer';
import { ready } from '../../../../../../src/services/gpu/ready';

const MAKERS = [
  ['additiveUpsample', createAdditiveUpsampleRenderer],
  ['starAggregateUpsample', createStarAggregateUpsampleRenderer],
] as const;

describe.each(MAKERS)('%s renderer', (_name, make) => {
  it('adds into HDR on colour and alpha, through a linear sampler', async () => {
    const device = fakeGpuDevice();
    const renderer = make(device, { targetFormat: 'rgba16float' });
    await compiled(device, ...Object.values(renderer.pipelines));
    const descs = device.calls.createRenderPipelineAsync;
    expect(descs).toHaveLength(1);
    const target = (descs[0]!.fragment as GPUFragmentState).targets![0]!;
    expect(target.blend).toEqual({
      color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
    });
    expect(device.calls.createSampler).toHaveLength(1);
    expect(device.calls.createSampler[0]!.magFilter).toBe('linear');
    expect(device.calls.createSampler[0]!.minFilter).toBe('linear');
  });

  it('draws one covering triangle around the view it is handed', async () => {
    const device = fakeGpuDevice();
    const renderer = make(device, { targetFormat: 'rgba16float' });
    await compiled(device, ...Object.values(renderer.pipelines));
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    const view = { __id: 'half-res' } as unknown as GPUTextureView;

    drawUpsample(pass, ready(device, renderer)!, view);

    const commands = device.calls.passes[0]!.commands;
    expect(commands.map((c) => c.method)).toEqual(['setPipeline', 'setBindGroup', 'draw']);
    expect(commands[2]!.args).toEqual([3]);
    const entries = Array.from(device.calls.createBindGroup[0]!.entries) as GPUBindGroupEntry[];
    expect(entries.find((e) => e.binding === 0)?.resource).toBe(view);
  });
});
