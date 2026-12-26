// The baked OVATION grid (`ovationOvalBase64.constants.ts`): one byte per degree, probability = byte / 255.
// Longitude L sits at column L + 180 (so column 180 is the prime meridian), latitude B at row
// 90 - B (row 0 is the north pole).
export const OVAL_GRID_WIDTH = 360;
export const OVAL_GRID_HEIGHT = 181;
/** Azimuths round each oval at which the grid's band is read (`OvalBandTable`): 3.75 degrees. */
export const OVAL_BAND_SECTORS = 96;
