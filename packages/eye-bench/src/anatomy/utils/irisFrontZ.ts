import {
  IRIS_PROFILE_INNER_MM,
  IRIS_PROFILE_STEP_MM,
} from '../../../../../src/layers/eye/globe/data/irisProfile.constants';

/** The iris front's z (mm) at `radiusMm`, read off its fitted profile; radii outside it take the end values. */
export function irisFrontZ(profileZ: Float32Array, radiusMm: number): number {
  const along = (radiusMm - IRIS_PROFILE_INNER_MM) / IRIS_PROFILE_STEP_MM;
  const lower = Math.min(profileZ.length - 1, Math.max(0, Math.floor(along)));
  const upper = Math.min(profileZ.length - 1, lower + 1);
  const t = Math.min(1, Math.max(0, along - lower));
  return profileZ[lower]! * (1 - t) + profileZ[upper]! * t;
}
