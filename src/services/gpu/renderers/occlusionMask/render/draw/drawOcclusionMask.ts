import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { OcclusionMaskDef } from '../../../../../../@types/rendering/OcclusionMaskDef';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { SampledDepthSceneOcclusion } from '../../../../../../@types/rendering/SampledDepthSceneOcclusion';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import {
  OCCLUSION_COVERAGE_GROUP_INDEX,
  OCCLUSION_COVERAGE_LAYOUT,
  createOcclusionCoverageBindGroup,
  writeOcclusionDepthFrame,
} from '../../../labels/occlusionCoverageGroup';
import { OCCLUSION_MASK_EMPTY_LAYOUT } from '../layouts/occlusionMaskEmptyLayout';

/**
 * Write the mask for `scene` (the overlay joint this view resolved) into a target of
 * `viewportPx`. Both bind groups are rebuilt per draw: `reconcile()` replaces the views the
 * joint wraps.
 */
export function drawOcclusionMask(
  pass: GPURenderPassEncoder,
  mask: Ready<OcclusionMaskDef>,
  scene: SampledDepthSceneOcclusion,
  viewportPx: Readonly<Vec2>,
): void {
  const { device, pipelines, resources } = mask;
  writeOcclusionDepthFrame(device, resources.depthFrame, scene.frame, viewportPx);
  pass.setBindGroup(
    OCCLUSION_COVERAGE_GROUP_INDEX,
    createOcclusionCoverageBindGroup(
      device,
      bindGroupLayout(device, OCCLUSION_COVERAGE_LAYOUT),
      scene,
      resources.depthFrame,
    ),
  );
  const emptyGroup = device.createBindGroup({
    label: 'occlusionMask-bg',
    layout: bindGroupLayout(device, OCCLUSION_MASK_EMPTY_LAYOUT),
    entries: [],
  });
  drawFullscreen(pass, pipelines.mask, emptyGroup);
}
