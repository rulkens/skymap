import type { Mat3 } from '../../../../../../@types/math/Mat3';
import type { CubeFaceBlitDef } from '../../../../../../@types/rendering/CubeFaceBlitDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import BLIT from '../../../../shaders/cubeFaceBlit/cubeFaceBlit.wesl?static';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { CUBE_FACE_BLIT_LAYOUT } from '../layouts/cubeFaceBlitLayout';

/**
 * Paint the face with the cube seen through `basis` (world-from-view columns, the face ctx's
 * `cam.poseBasis`).
 */
export const drawCubeFaceBlit: DrawFn<
  CubeFaceBlitDef,
  [basis: Readonly<Mat3>, cube: GPUTextureView]
> = (pass, blit, basis, cube) => {
  const { device, pipelines, resources } = blit;
  writeUniformBuffer(device, resources.uniforms, BLIT.structs.BlitUniforms.uniform, { basis });
  drawFullscreen(
    pass,
    pipelines.blit,
    bindGroup(device, CUBE_FACE_BLIT_LAYOUT, {
      blit: resources.uniforms,
      skyCube: cube,
      skySampler: resources.sampler,
    }),
  );
};
