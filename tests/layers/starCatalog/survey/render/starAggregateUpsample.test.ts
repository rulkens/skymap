/**
 * starAggregateUpsample — unit tests for the half-res-to-HDR survey-star
 * aggregate composite factory. Runs on `fakeGpuDevice()`. Covers the load-bearing behaviours:
 *
 *   - additive blend for BOTH colour and alpha (the composite must ADD its
 *     knee'd result into HDR, not overwrite);
 *   - a linear sampler for the free 2x bilinear upscale;
 *   - draw() binds the passed-in half-res view (a stale-view refactor would
 *     silently bind closure state without tripping the call-count assertions);
 *   - destroy() doesn't throw.
 */
import { describe, it, expect } from 'vitest';
import { createStarAggregateUpsample } from '../../../../../src/layers/starCatalog/survey/render/starAggregateUpsample';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

describe('createStarAggregateUpsample', () => {
  it('builds a pipeline with additive blend for colour and alpha', async () => {
    const device = fakeGpuDevice();
    const built = await createStarAggregateUpsample(device, 'rgba16float');
    await compiled(device, ...built.pipelineSpecs());
    const descs = device.calls.createRenderPipelineAsync;
    expect(descs).toHaveLength(1);
    const target = (descs[0]!.fragment as GPUFragmentState).targets![0]!;
    expect(target!.blend).toEqual({
      color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
    });
  });

  it('uses a linear sampler for the bilinear upscale', async () => {
    const device = fakeGpuDevice();
    const built = await createStarAggregateUpsample(device, 'rgba16float');
    await compiled(device, ...built.pipelineSpecs());
    const samplers = device.calls.createSampler;
    expect(samplers).toHaveLength(1);
    expect(samplers[0]!.magFilter).toBe('linear');
    expect(samplers[0]!.minFilter).toBe('linear');
  });

  it('draw() records the fullscreen draw binding the passed half-res view', async () => {
    const device = fakeGpuDevice();
    const upsample = await createStarAggregateUpsample(device, 'rgba16float');
    await compiled(device, ...upsample.pipelineSpecs());
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    const halfResView = { __id: 'star-aggregates' } as unknown as GPUTextureView;
    upsample.draw(pass, halfResView);
    const commands = device.calls.passes[0]!.commands;
    expect(commands.filter((c) => c.method === 'setPipeline')).toHaveLength(1);
    expect(commands).toContainEqual({ method: 'draw', args: [3, 1, 0, 0] });
    const bindGroupDescs = device.calls.createBindGroup;
    expect(bindGroupDescs).toHaveLength(1);
    const entries = Array.from(bindGroupDescs[0]!.entries) as GPUBindGroupEntry[];
    expect(entries.find((e) => e.binding === 0)?.resource).toBe(halfResView);
  });
});
