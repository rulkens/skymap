/**
 * cubeFaceBlitRenderer — a covering triangle that paints the current colour
 * attachment with a cube sampled through a basis (`shaders/cubeFaceBlit`). One
 * uniform buffer, rewritten per draw: a capture face is its own command buffer
 * (`renderFrame`), so no second write lands before this one's submit.
 */

import type { CubeFaceBlitRenderer } from '../../../../@types/rendering/CubeFaceBlitRenderer';
import type { Mat3 } from '../../../../@types/math/Mat3';
import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import { CUBE_FACE_BLIT_LAYOUT, cubeFaceBlitPipeline } from './cubeFaceBlitRendererPipelines';

// A WGSL `mat3x3<f32>` is three 16-byte columns: 12 floats, not 9.
const BASIS_UNIFORM_FLOATS = 12;

export function createCubeFaceBlitRenderer(init: {
  readonly device: GPUDevice;
  readonly targetFormat: GPUTextureFormat;
}): CubeFaceBlitRenderer {
  const { device, targetFormat } = init;

  const uniformBuffer = device.createBuffer({
    label: 'cubeFaceBlit-uniform',
    size: BASIS_UNIFORM_FLOATS * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const uniformScratch = new Float32Array(BASIS_UNIFORM_FLOATS);

  const sampler = device.createSampler({
    label: 'cubeFaceBlit-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
  });

  const blitLayout = bindGroupLayout(device, CUBE_FACE_BLIT_LAYOUT);
  const spec = cubeFaceBlitPipeline(targetFormat);

  function draw(pass: GPURenderPassEncoder, basis: Readonly<Mat3>, cube: GPUTextureView): void {
    for (let column = 0; column < 3; column++) {
      uniformScratch[column * 4] = basis[column * 3]!;
      uniformScratch[column * 4 + 1] = basis[column * 3 + 1]!;
      uniformScratch[column * 4 + 2] = basis[column * 3 + 2]!;
    }
    device.queue.writeBuffer(uniformBuffer, 0, uniformScratch);
    // Rebuilt per draw around the caller's cube view, for the lens renderer's
    // reason: a cached group could bind a view a `reconcile()` has replaced.
    const bindGroup = device.createBindGroup({
      label: 'cubeFaceBlit-bg',
      layout: blitLayout,
      entries: [
        { binding: 0, resource: { buffer: uniformBuffer } },
        { binding: 1, resource: cube },
        { binding: 2, resource: sampler },
      ],
    });
    pass.setPipeline(pipeline(device, spec));
    pass.setBindGroup(0, bindGroup);
    pass.draw(3);
  }

  function destroy(): void {
    uniformBuffer.destroy();
  }

  const renderer: CubeFaceBlitRenderer = {
    label: 'cubeFaceBlitRenderer',
    draw,
    pipelineSpecs: [spec],
    destroy,
  };
  renderer satisfies LegacyRenderer;
  return renderer;
}
