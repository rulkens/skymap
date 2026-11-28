/** One HDR environment the eye can sit in, decoded from its baked files (format:
 * packages/eye-bench/scripts/README.md). Radiance is scene-referred and not yet exposed. */
export type EyeEnvironment = {
  /** Mip 0's face size in texels; mip m is `faceSize >> m`. */
  readonly faceSize: number;
  readonly mipCount: number;
  /** Float16 RGBA texels, mip by mip, face by face (+x -x +y -y +z -z), rows top to bottom. */
  readonly cube: ArrayBuffer;
  /** 9 RGB radiance SH coefficients, order l*l + l + m, real basis in the eye frame. */
  readonly shRadiance: readonly (readonly [number, number, number])[];
  /** Brings the mean radiance to 1; multiplies cube samples and SH alike. */
  readonly exposureScale: number;
};
