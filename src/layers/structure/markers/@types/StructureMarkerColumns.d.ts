/** One column per marker attribute (`structureMarker/io.wesl` `VsIn`), one row per marker: the first three are 4 numbers a row, `pickable` 1. */
export type StructureMarkerColumns = {
  readonly positionAndRadius: Float32Array;
  readonly haloColorAndAlpha: Float32Array;
  readonly ringColorAndAlpha: Float32Array;
  readonly pickable: Float32Array;
};
