import type { DomeResampleDef } from '../../../../../../@types/rendering/DomeResampleDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { DOME_RESAMPLE_OCCLUSION_LAYOUT } from '../layouts/domeResampleOcclusionLayout';

/** Resample the dome's occlusion masks; `faceMasks` is the whole `dome-cube-occlusion` row, the same shape as the colour faces. */
export const drawDomeOcclusionResample: DrawFn<DomeResampleDef, [faceMasks: GPUTextureView]> = (
  pass,
  dome,
  faceMasks,
) => {
  const { device, pipelines } = dome;
  drawFullscreen(
    pass,
    pipelines.occlusion,
    bindGroup(device, DOME_RESAMPLE_OCCLUSION_LAYOUT, { faceMasks }),
  );
};
