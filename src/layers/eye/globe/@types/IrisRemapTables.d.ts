/** The iris under one pupil, as the shader reads it (io.wesl `irisProfile`, `irisRest`): entry i
 * at current radius pupil + i / entriesPerMm, out to the root. */
export type IrisRemapTables = {
  /** The front's height (mm) there: the measured profile at the tissue's rest radius. */
  readonly profileZ: Float32Array;
  /** The rest radius (mm) of the tissue there: which ring of the iris map it carries. */
  readonly restRadiusMm: Float32Array;
  readonly entriesPerMm: number;
};
