import type { EyeGeometry } from '../../../../src/layers/eye/globe/@types/geometry/EyeGeometry';
import type { Vec3 } from '../../../shared/src/@types/math/Vec3';

/** What an anchor is computed from: the loaded model's fits, and a vessel found in the sclera map. */
export type AnatomyFrame = {
  readonly geometry: EyeGeometry;
  /** Where the sclera map has a visible vessel, as a direction from the globe centre; null when none was found. */
  readonly vesselDirection: Vec3 | null;
};
