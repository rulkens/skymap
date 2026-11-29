import type { EyeMeshPart } from '../../../../../@types/eye/EyeMeshPart';

/** The muscles with their insertions laid into the sclera (`tendonMelt`), and how far each vertex
 * went: 0 keeps the muscle's own shape, 1 lies on the sclera and shades as it. */
export type EyeTendonMelt = {
  readonly part: EyeMeshPart;
  /** One per vertex. */
  readonly melt: Float32Array;
};
