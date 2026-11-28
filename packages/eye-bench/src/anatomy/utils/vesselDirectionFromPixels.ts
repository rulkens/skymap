import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { VESSEL_AZIMUTH_RANGE_DEG, VESSEL_POLAR_RANGE_DEG } from '../data/anatomy.constants';
import { directionFromPolar } from './directionFromPolar';

const DEG = Math.PI / 180;

/** The direction from the globe centre of the sclera map's highest alpha inside the search window,
 * `size` texels square (RGBA bytes): alpha holds the superficial (conjunctival) vessels, rgb only
 * the deep ones. The map is a disc round the optical axis, radius = polar angle / 2 pi
 * (shaders/eye/sclera.wesl `scleraMapUv`), which this inverts. Null when no texel there has any. */
export function vesselDirectionFromPixels(rgba: Uint8ClampedArray, size: number): Vec3 | null {
  const [polarMin, polarMax] = VESSEL_POLAR_RANGE_DEG;
  const [azMin, azMax] = VESSEL_AZIMUTH_RANGE_DEG;
  let best: Vec3 | null = null;
  let bestAlpha = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const du = (x + 0.5) / size - 0.5;
      const dv = (y + 0.5) / size - 0.5;
      const polar = (2 * Math.PI * Math.hypot(du, dv)) / DEG;
      const azimuth = Math.atan2(dv, du) / DEG;
      if (polar < polarMin || polar > polarMax || azimuth < azMin || azimuth > azMax) continue;
      const alpha = rgba[(y * size + x) * 4 + 3]!;
      if (alpha <= bestAlpha) continue;
      bestAlpha = alpha;
      best = directionFromPolar(polar * DEG, azimuth * DEG);
    }
  }
  return best;
}
