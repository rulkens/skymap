import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';

/** Where a ray from outside can reach the retina: the pupil, and the cut when one is on. */
export type EyeOpenings = {
  /** The pupil's plane (the iris margin's z, mm) and its radius there. */
  readonly pupilZMm: number;
  readonly pupilRadiusMm: number;
  /** The renderer's cut plane (`cutPlaneOf`); all zero when off. */
  readonly clipPlane: NonNullable<EyeDrawFlags['clipPlane']>;
};
