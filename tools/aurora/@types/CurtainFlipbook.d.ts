/** The baked curtain strip: `frames` box-filtered states of the electron flux, oldest (smooth)
 *  first, each `width` texels along the curtain by `height` across it, one byte per texel. */
export type CurtainFlipbook = {
  readonly width: number;
  readonly height: number;
  readonly frames: number;
  /** The strip's periodic length and its full width, in km. */
  readonly alongKm: number;
  readonly acrossKm: number;
  readonly bytes: Uint8Array;
};
