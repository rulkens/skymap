import {
  IRIS_PROFILE_BINS,
  IRIS_PROFILE_INNER_MM,
  IRIS_PROFILE_STEP_MM,
} from '../data/irisProfile.constants';

/**
 * The iris front's height z(r) sampled at the profile radii, from the iris front mesh's vertices
 * (xyz mm). Each entry is a line fitted to the vertices within one step of it, tent-weighted, and
 * read at the entry's radius: a plain weighted mean would drift inward at the ends, where the
 * mesh starts past the first radius (the pupil margin at 2.06 mm). An entry no vertex reaches
 * takes its nearest filled neighbour's height.
 */
export function irisFrontProfile(positions: Float32Array): Float32Array {
  // Per entry: Σw, Σw·r, Σw·z, Σw·r², Σw·r·z, with r relative to the entry's radius.
  const sums = Array.from({ length: IRIS_PROFILE_BINS }, () => [0, 0, 0, 0, 0]);
  for (let at = 0; at + 2 < positions.length; at += 3) {
    const radius = Math.hypot(positions[at]!, positions[at + 1]!);
    const height = positions[at + 2]!;
    const along = (radius - IRIS_PROFILE_INNER_MM) / IRIS_PROFILE_STEP_MM;
    for (let bin = Math.floor(along); bin <= Math.floor(along) + 1; bin++) {
      const sum = sums[bin];
      const weight = 1 - Math.abs(along - bin);
      if (sum === undefined || weight <= 0) continue;
      const offset = radius - (IRIS_PROFILE_INNER_MM + bin * IRIS_PROFILE_STEP_MM);
      sum[0]! += weight;
      sum[1]! += weight * offset;
      sum[2]! += weight * height;
      sum[3]! += weight * offset * offset;
      sum[4]! += weight * offset * height;
    }
  }
  const fitted = sums.map(([w = 0, wr = 0, wz = 0, wrr = 0, wrz = 0]) => {
    if (w === 0) return null;
    const spread = w * wrr - wr * wr;
    // One ring alone fixes no slope; its mean height is the best read.
    const slope = spread > 1e-12 * w * w ? (w * wrz - wr * wz) / spread : 0;
    return (wz - slope * wr) / w;
  });
  const filled = [...fitted.keys()].filter((bin) => fitted[bin] !== null);
  if (filled.length === 0) throw new Error('irisFrontProfile: no vertex within the profile radii');
  return Float32Array.from({ length: IRIS_PROFILE_BINS }, (_, bin) => {
    const source = filled.reduce((best, f) =>
      Math.abs(f - bin) < Math.abs(best - bin) ? f : best,
    );
    return fitted[source]!;
  });
}
