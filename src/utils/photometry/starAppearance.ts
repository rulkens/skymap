import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { starExposureRamp } from './starExposureRamp';

/**
 * starAppearance — the dot size and exposure every point source is drawn with from this eye:
 * the star sliders, the exposure ramped by the camera's distance from the Sun. Stars and
 * bodies' glints both read it, so equal magnitudes look equal.
 */
export function starAppearance(
  settings: {
    readonly sizePx: number;
    readonly brightness: number;
    readonly exposureNearX: number;
    readonly exposureMidX: number;
    readonly exposureFarX: number;
  },
  camPosMpc: Readonly<Vec3>,
): { readonly sizePx: number; readonly brightness: number } {
  const ramp = starExposureRamp(
    Math.hypot(camPosMpc[0], camPosMpc[1], camPosMpc[2]),
    settings.exposureNearX,
    settings.exposureMidX,
    settings.exposureFarX,
  );
  return { sizePx: settings.sizePx, brightness: settings.brightness * ramp };
}
