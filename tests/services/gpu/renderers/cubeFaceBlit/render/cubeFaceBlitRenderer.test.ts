/**
 * cubeFaceBlitRenderer — structural tests against the fake GPUDevice. Pinned: the
 * bind group wraps the cube view handed to THAT draw (a cached group would bind
 * a view a reconcile replaced), and the basis reaches the uniform buffer before
 * the draw, column-padded the way WGSL lays out a `mat3x3<f32>`.
 */

import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { createCubeFaceBlitRenderer } from '../../../../../../src/services/gpu/renderers/cubeFaceBlit/render/cubeFaceBlitRenderer';
import { drawCubeFaceBlit } from '../../../../../../src/services/gpu/renderers/cubeFaceBlit/render/draw/drawCubeFaceBlit';
import { ready } from '../../../../../../src/services/gpu/ready';
import type { Mat3 } from '../../../../../../src/@types/math/Mat3';

describe('createCubeFaceBlitRenderer', () => {
  it('rebuilds its bind group per draw around the given cube view and writes the basis before the draw', async () => {
    const device = fakeGpuDevice();
    const renderer = createCubeFaceBlitRenderer(device, { targetFormat: 'rgba16float' });
    await compiled(device, ...Object.values(renderer.pipelines));
    const blit = ready(device, renderer)!;
    const basis: Mat3 = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const cubeA = { __view: 'a' } as unknown as GPUTextureView;
    const cubeB = { __view: 'b' } as unknown as GPUTextureView;
    const encoder = device.createCommandEncoder();

    drawCubeFaceBlit(encoder.beginRenderPass({} as GPURenderPassDescriptor), blit, basis, cubeA);
    drawCubeFaceBlit(encoder.beginRenderPass({} as GPURenderPassDescriptor), blit, basis, cubeB);

    const cubeOf = (desc: GPUBindGroupDescriptor) =>
      Array.from(desc.entries).find((e) => e.binding === 1)!.resource;
    expect(device.calls.createBindGroup.map(cubeOf)).toEqual([cubeA, cubeB]);
    const [passA] = device.calls.passes;
    expect(passA!.commands.map((c) => c.method)).toEqual(['setPipeline', 'setBindGroup', 'draw']);

    // The basis pads each 3-float column to 16 bytes, as WGSL lays out a mat3x3<f32>.
    expect(Array.from(device.calls.writeBuffer[0]!.data as Float32Array)).toEqual([
      1, 2, 3, 0, 4, 5, 6, 0, 7, 8, 9, 0,
    ]);
    expect(passA!.commands[2]!.args).toEqual([3]);
  });
});
