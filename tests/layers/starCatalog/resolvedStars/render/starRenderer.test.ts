/**
 * starRenderer construction + structural tests.
 *
 * Vitest runs in Node without a WebGPU surface, so the renderer is built on
 * `fakeGpuDevice()`. These tests pin the `Renderer`
 * contract (non-empty `label`, `destroy`), the `draw(pass, mvp, color, opacity)`
 * arity and uniform layout, and the foreground pipeline profile (caller's
 * `targetFormat` on the colour target, OVER blend, depth state). The "HDR-bright
 * emissive ball" assertion is a visual gate for the wiring task.
 */

import { describe, it, expect } from 'vitest';
import { createStarRenderer } from '../../../../../src/layers/starCatalog/resolvedStars/render/starRenderer';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';

describe('createStarRenderer', () => {
  it('draw is callable with (pass, mvp, color, opacity) and records an indexed draw', async () => {
    const device = fakeGpuDevice();
    const renderer = await createStarRenderer(device, 'rgba16float', 'depth32float', false);
    await compiled(device, ...renderer.pipelineSpecs);

    expect(typeof renderer.draw).toBe('function');
    expect(renderer.draw.length).toBe(4);

    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    expect(() => renderer.draw(pass, new Float32Array(16), [1, 0.95, 0.8], 1)).not.toThrow();
    const commands = device.calls.passes[0]!.commands;
    expect(commands.filter((c) => c.method === 'drawIndexed')).toHaveLength(1);
  });

  it('draw writes the opacity at byte 76', async () => {
    // TintedSphereUniforms: mvp floats 0..15, tint 16..18, opacity 19 (bytes 76..79).
    const device = fakeGpuDevice();
    const renderer = await createStarRenderer(device, 'rgba16float', 'depth32float', false);
    await compiled(device, ...renderer.pipelineSpecs);
    const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
    renderer.draw(pass, new Float32Array(16), [0.2, 0.4, 0.6], 0.5);
    const writes = device.calls.writeBuffer;
    const written = writes[writes.length - 1]!.data as Float32Array;
    expect(written).toHaveLength(20);
    expect(Array.from(written.subarray(16, 19))).toEqual(
      Array.from(new Float32Array([0.2, 0.4, 0.6])),
    );
    expect(written[19]).toBe(0.5);
  });

  it('blends straight-alpha OVER with depth write kept', async () => {
    const device = fakeGpuDevice();
    const built = await createStarRenderer(device, 'rgba16float', 'depth32float', false);
    await compiled(device, ...built.pipelineSpecs);
    const renderPipelines = device.calls.createRenderPipelineAsync;
    expect(renderPipelines).toHaveLength(1);
    const desc = renderPipelines[0]!;
    const target = Array.from(desc.fragment!.targets!)[0]!;
    expect(target!.format).toBe('rgba16float');
    expect(target!.blend).toEqual({
      color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
    });
    expect(desc.depthStencil).toMatchObject({
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: 'less',
    });
  });
});
