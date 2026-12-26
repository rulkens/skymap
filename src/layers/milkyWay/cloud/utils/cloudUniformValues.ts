import type { MilkyWayCloudDrawArgs } from '../@types/MilkyWayCloudDrawArgs';
import { MILKY_WAY_MODEL_SCALE } from '../../../../data/milkyWay/milkyWayModelScale';

/**
 * io.wesl's `Uniforms` values for one cloud draw. The look knobs are the caller's live
 * `settings.milkyWay.cloud`, so a DebugPanel slider lands on the next frame; only the model
 * scale is fixed (it derives from the generation preset's radius).
 */
export function cloudUniformValues(args: MilkyWayCloudDrawArgs) {
  const { vp, viewportPx, pxPerRad, camPosModel, model, fadeAlpha, tuning } = args;
  return {
    cam: { viewProj: vp, viewportPx, pxPerRad },
    model,
    camPosModel: [camPosModel[0], camPosModel[1], camPosModel[2], 0] as const,
    params0: [fadeAlpha, tuning.exposure, MILKY_WAY_MODEL_SCALE, tuning.softness] as const,
    params1: [
      tuning.starPxMin,
      tuning.starPxMax,
      tuning.starSizeScale,
      tuning.lodApparent,
    ] as const,
  };
}
