import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';

/** What a sight line meets in the eye (`isSightLineOpen`): the opaque shell with its front opening,
 * the pupil, and the cut when one is on. */
export type EyeOpenings = {
  /** The shell's radius per polar bin, NaN in the cornea's cone (`sightShellRadii`). */
  readonly shellRadiiMm: Float32Array;
  /** The pupil's plane (the iris margin's z, mm) and its radius there. */
  readonly pupilZMm: number;
  readonly pupilRadiusMm: number;
  /** The renderer's cut plane as drawn (`clipPlaneOf`); all zero when off. */
  readonly clipPlane: NonNullable<EyeDrawFlags['clipPlane']>;
};
