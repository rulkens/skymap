import type { Mat3 } from '../../../../../../@types/math/Mat3';
import type { CubeFaceBlitDef } from '../../../../../../@types/rendering/CubeFaceBlitDef';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import BLIT from '../../../../shaders/cubeFaceBlit/cubeFaceBlit.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { CUBE_FACE_BLIT_UNIFORM_SCRATCH } from '../../data/cubeFaceBlitUniformScratch';
import { CUBE_FACE_BLIT_LAYOUT } from '../layouts/cubeFaceBlitLayout';

/**
 * Paint the face with the cube seen through `basis` (world-from-view columns, the face ctx's
 * `cam.poseBasis`). The bind group is rebuilt around the caller's `cube` view: a cached one
 * could bind a view a `reconcile()` has replaced.
 */
export function drawCubeFaceBlit(
  pass: GPURenderPassEncoder,
  blit: Ready<CubeFaceBlitDef>,
  basis: Readonly<Mat3>,
  cube: GPUTextureView,
): void {
  const { device, pipelines, resources } = blit;
  writeUniforms(BLIT.structs.BlitUniforms.uniform, CUBE_FACE_BLIT_UNIFORM_SCRATCH, { basis });
  device.queue.writeBuffer(resources.uniforms, 0, CUBE_FACE_BLIT_UNIFORM_SCRATCH);
  const bindGroup = device.createBindGroup({
    label: 'cubeFaceBlit-bg',
    layout: bindGroupLayout(device, CUBE_FACE_BLIT_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: resources.uniforms } },
      { binding: 1, resource: cube },
      { binding: 2, resource: resources.sampler },
    ],
  });
  drawFullscreen(pass, pipelines.blit, bindGroup);
}
