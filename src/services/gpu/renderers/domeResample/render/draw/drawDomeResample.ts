import type { DomeResampleDef } from '../../../../../../@types/rendering/DomeResampleDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import { drawFullscreen } from '../../../../resources/drawFullscreen';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { DOME_RESAMPLE_LAYOUT } from '../layouts/domeResampleLayout';

/**
 * Resample the dome's colour faces into the current target. `faces` is the whole `dome-cube`
 * row, a `2d-array` view over its 5 layers.
 */
export const drawDomeResample: DrawFn<DomeResampleDef, [faces: GPUTextureView]> = (
  pass,
  dome,
  faces,
) => {
  const { device, pipelines, resources } = dome;
  drawFullscreen(
    pass,
    pipelines.colour,
    bindGroup(device, DOME_RESAMPLE_LAYOUT, { faces, faceSampler: resources.sampler }),
  );
};
