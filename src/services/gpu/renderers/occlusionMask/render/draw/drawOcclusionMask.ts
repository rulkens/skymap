import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { OcclusionMaskDef } from '../../../../../../@types/rendering/OcclusionMaskDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { SampledDepthSceneOcclusion } from '../../../../../../@types/rendering/SampledDepthSceneOcclusion';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import {
  OCCLUSION_COVERAGE_GROUP_INDEX,
  createOcclusionCoverageBindGroup,
  writeOcclusionDepthFrame,
} from '../../../labels/occlusionCoverageGroup';
import { OCCLUSION_MASK_EMPTY_LAYOUT } from '../layouts/occlusionMaskEmptyLayout';

/**
 * Write the mask for `scene` (the overlay joint this view resolved) into a target of
 * `viewportPx`.
 */
export const drawOcclusionMask: DrawFn<
  OcclusionMaskDef,
  [scene: SampledDepthSceneOcclusion, viewportPx: Readonly<Vec2>]
> = (pass, mask, scene, viewportPx) => {
  const { device, pipelines, resources } = mask;
  writeOcclusionDepthFrame(device, resources.depthFrame, scene.frame, viewportPx);
  pass.setBindGroup(
    OCCLUSION_COVERAGE_GROUP_INDEX,
    createOcclusionCoverageBindGroup(device, scene, resources.depthFrame),
  );
  drawFullscreen(pass, pipelines.mask, bindGroup(device, OCCLUSION_MASK_EMPTY_LAYOUT, {}));
};
