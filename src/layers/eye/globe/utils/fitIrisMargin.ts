import type { EyeIrisMargin } from '../@types/geometry/EyeIrisMargin';
import { IRIS_MARGIN_FIT_MM } from '../data/pupilFit.constants';

/**
 * The pupil margin's torus from the iris mesh's vertices (xyz mm, every primitive): a circle
 * fitted to the rim's (radius, z) section by algebraic least squares about the points' mean
 * (Kåsa), which is closed-form, so no solver. On the model the fit's residual is about 1.5 µm.
 */
export function fitIrisMargin(positionSets: readonly Float32Array[]): EyeIrisMargin {
  const rim: [number, number][] = [];
  for (const positions of positionSets) {
    for (let at = 0; at + 2 < positions.length; at += 3) {
      const radius = Math.hypot(positions[at]!, positions[at + 1]!);
      if (radius < IRIS_MARGIN_FIT_MM) rim.push([radius, positions[at + 2]!]);
    }
  }
  if (rim.length < 3) throw new Error('fitIrisMargin: no pupil margin in the iris mesh');
  const meanR = rim.reduce((sum, [r]) => sum + r, 0) / rim.length;
  const meanZ = rim.reduce((sum, [, z]) => sum + z, 0) / rim.length;
  let suu = 0;
  let svv = 0;
  let suv = 0;
  let su3 = 0;
  let sv3 = 0;
  let suvv = 0;
  let svuu = 0;
  for (const [r, z] of rim) {
    const u = r - meanR;
    const v = z - meanZ;
    suu += u * u;
    svv += v * v;
    suv += u * v;
    su3 += u * u * u;
    sv3 += v * v * v;
    suvv += u * v * v;
    svuu += v * u * u;
  }
  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-18) throw new Error('fitIrisMargin: the rim vertices are collinear');
  const rightU = 0.5 * (su3 + suvv);
  const rightV = 0.5 * (sv3 + svuu);
  const u0 = (rightU * svv - rightV * suv) / det;
  const v0 = (suu * rightV - suv * rightU) / det;
  return {
    centreRadiusMm: meanR + u0,
    centreZMm: meanZ + v0,
    tubeRadiusMm: Math.sqrt(u0 * u0 + v0 * v0 + (suu + svv) / rim.length),
  };
}
