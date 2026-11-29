/** The repeats of the chromatin cube a nucleus holds (`listChromatinTiles`): each tile's integer
 * corner in tile units of the cell's µm, and which of the 24 cube turns (`properCubeRotations`)
 * it is drawn in, so neighbours differ. */
export type ChromatinTiles = {
  readonly corners: Int32Array;
  readonly turns: Uint8Array;
};
