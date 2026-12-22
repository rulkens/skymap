// The auroral band's own coordinates, shared by the bake and the march: x runs around the oval
// (periodic), y across the band, and a third axis carries the flow from calm to wound up. One
// tile of the pattern covers part of the oval and repeats around it; the forecast grid then
// dims and disturbs each stretch differently, so the repeat does not show as a copy.

/** Cells around one tile and across the band; the textures have one texel per cell. */
export const BAND_WIDTH_CELLS = 1024;
export const BAND_HEIGHT_CELLS = 128;
export const BAND_CELL_KM = 8;
/** The pattern's periodic length along the oval. */
export const BAND_TILE_KM = BAND_WIDTH_CELLS * BAND_CELL_KM;
/** The fine fluid's cells, which are the footprint texture's texels, per cell each way: 4 km,
 *  so an eddy 20 km across is five of them (`FINE_CELLS` in `shaders/aurora/io.wesl`). */
export const BAND_FINE_CELLS = 2;
/** The footprint keeps the distance to the nearest dye up to this many of its texels: past the
 *  march's longest step (`DYE_REACH_TEXELS` in `shaders/aurora/io.wesl`). */
export const BAND_DYE_REACH_TEXELS = 64;
/** Stages of the flow kept, calm first. */
export const BAND_FRAMES = 16;
/** Tiles around the oval: 2 x 8192 km, about one circuit at an oval's usual size. */
export const BAND_TILES = 2;
/** Distances are kept up to this far from a curtain, km; beyond it the field is flat. */
export const BAND_REACH_KM = 480;
/** A curtain's brightness is drawn afresh every this many km along it (`BandSpline.patches`). */
export const BAND_PATCH_KM = 160;
/** The flow starts from at most this many vortices (`MAX_VORTICES` in `shaders/aurora/io.wesl`). */
export const BAND_MAX_VORTICES = 32;
