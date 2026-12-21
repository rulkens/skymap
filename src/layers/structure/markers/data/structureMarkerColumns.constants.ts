/** One record per field of `MARKER_VERTEX_BUFFERS` (`VsIn` in `structureMarker/io.wesl`): the numbers one marker takes in each column. */
export const MARKER_COLUMNS = {
  positionAndRadius: { floats: 4 },
  haloColorAndAlpha: { floats: 4 },
  ringColorAndAlpha: { floats: 4 },
  pickable: { floats: 1 },
} as const;
