import { STAR_GLOW_MIN_PX, STAR_SIZE_REF_PX } from '../../data/rendering/starCullSlack.constants';
import {
  STAR_FLUX_EXPOSURE,
  STAR_PEAK_K_GAUSS,
  STAR_REF_PX_PER_RAD,
} from '../../data/rendering/starPeak.constants';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { starExposureRamp } from './starExposureRamp';

/**
 * starPeakPerFlux — the centre intensity a star of apparent flux 1 (magnitude 0) is drawn
 * with from this eye: `starPeakIntensity` under the star sliders and the exposure ramp.
 */
export function starPeakPerFlux(
  settings: {
    readonly sizePx: number;
    readonly brightness: number;
    readonly exposureNearX: number;
    readonly exposureMidX: number;
    readonly exposureFarX: number;
  },
  camPosMpc: Readonly<Vec3>,
  pxPerRad: number,
): number {
  const ramp = starExposureRamp(
    Math.hypot(camPosMpc[0], camPosMpc[1], camPosMpc[2]),
    settings.exposureNearX,
    settings.exposureMidX,
    settings.exposureFarX,
  );
  const radiusRefPx =
    ((STAR_GLOW_MIN_PX * settings.sizePx) / STAR_SIZE_REF_PX) * (STAR_REF_PX_PER_RAD / pxPerRad);
  return (STAR_FLUX_EXPOSURE * settings.brightness * ramp) / (STAR_PEAK_K_GAUSS * radiusRefPx ** 2);
}
