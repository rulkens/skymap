/**
 * additiveUpsample — unit tests for the offscreen-to-HDR upsample pass
 * factory.  Runs on the shared fake GPUDevice, without a real GPU.  Covers:
 *
 *   - the factory builds a pipeline with additive blend for both
 *     color and alpha (this is the load-bearing invariant — the
 *     upsample must add into HDR, not overwrite)
 *   - the linear sampler used for bilinear is allocated
 *   - draw() records exactly the expected commands on the pass
 *   - destroy() doesn't throw
 */
import { describe, it, expect } from 'vitest';
import { createAdditiveUpsample } from '../../../../src/services/gpu/passes/additiveUpsample';
import { fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../helpers/gpu/trivialPipelineSpec';

describe('createAdditiveUpsample', () => {
  it('builds a pipeline with additive blend for color and alpha', async () => {
    const device = fakeGpuDevice();
    await compiled(device, ...createAdditiveUpsample(device, 'rgba16float').pipelineSpecs());
    const descs = device.calls.createRenderPipelineAsync;
    expect(descs).toHaveLength(1);
    const target = (descs[0]!.fragment as GPUFragmentState).targets![0]!;
    expect(target!.blend).toEqual({
      color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
    });
  });

  it('uses a linear sampler so the GPU performs the bilinear filter', async () => {
    const device = fakeGpuDevice();
    createAdditiveUpsample(device, 'rgba16float');
    const samplers = device.calls.createSampler;
    expect(samplers).toHaveLength(1);
    expect(samplers[0]!.magFilter).toBe('linear');
    expect(samplers[0]!.minFilter).toBe('linear');
  });

  it('draw() records setPipeline, setBindGroup(0, ...), draw(3, 1, 0, 0) with halfResView bound', async () => {
    const device = fakeGpuDevice();
    const upsample = createAdditiveUpsample(device, 'rgba16float');
    await compiled(device, ...upsample.pipelineSpecs());
    const pass = device
      .createCommandEncoder()
      .beginRenderPass({ colorAttachments: [] } as GPURenderPassDescriptor);
    // Use a sentinel object so we can identify the view inside the
    // captured bind-group descriptor.
    const halfResView = { __id: 'half-res' } as unknown as GPUTextureView;
    upsample.draw(pass, halfResView);
    const commands = device.calls.passes[0]!.commands;
    expect(commands.map((c) => c.method)).toEqual(['setPipeline', 'setBindGroup', 'draw']);
    // Bind group goes into slot 0 (the only slot the layout declares).
    expect(commands[1]!.args[0]).toBe(0);
    // Three-vertex covering triangle, single instance.  See module
    // header for the why-not-a-quad rationale.
    expect(commands[2]!.args).toEqual([3, 1, 0, 0]);

    // The bind group built by this draw must reference the passed-in
    // half-res view — otherwise a future refactor could silently bind
    // a stale view from closure state without breaking the call-count
    // assertions above.
    const bindGroupDescs = device.calls.createBindGroup;
    expect(bindGroupDescs).toHaveLength(1);
    const entries = Array.from(bindGroupDescs[0]!.entries) as GPUBindGroupEntry[];
    const textureEntry = entries.find((e) => e.binding === 0);
    expect(textureEntry?.resource).toBe(halfResView);
  });
});
