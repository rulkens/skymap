/** How a pupil radius squeezes the iris (`irisRestRadius`), tabulated per draw for the shader
 * by `irisRemapTables`. */
export type PupilRemap = {
  /** The pupil's radius at the iris, mm: where the margin's roll has its waist. */
  readonly pupilRadiusMm: number;
  /** Rest radius² − pupil radius², mm²: what the area-preserving map adds to r². */
  readonly restMinusPupilSqMm2: number;
  /** Out to this current radius (mm), the collarette's, the map preserves area; from here it
   * eases to the identity at the root. */
  readonly holdRadiusMm: number;
  /** The iris root (mm), read off the model: fixed under dilation, the iris map's outer edge. */
  readonly rootRadiusMm: number;
};
