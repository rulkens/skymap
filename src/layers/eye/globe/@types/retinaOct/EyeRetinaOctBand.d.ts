/** One tissue band between two neighbouring OCT boundaries, as `retinaLayers` draws it. */
export type EyeRetinaOctBand = {
  /** The layers it spans, histology names. */
  readonly label: string;
  /** Linear albedo where the scan is brightest; darker backscatter dims it. */
  readonly albedo: readonly [number, number, number];
  /** Where the colour comes from. */
  readonly source: string;
};
