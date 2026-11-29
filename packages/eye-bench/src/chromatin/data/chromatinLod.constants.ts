/** The chromatin's tiles and levels of detail (`planChromatinDraw`, eyeBench/chromatin/item.wesl).
 * An item farther than FULL_DETAIL_NM is kept with chance (FULL_DETAIL_NM / d)² and grows by
 * d / FULL_DETAIL_NM, so the cover per solid angle stays the same, up to GROWTH_CAP_LEVELS
 * doublings; past that the items only thin. Values picked by eye [M]. */
export const CHROMATIN_FULL_DETAIL_NM = 1000;
export const CHROMATIN_GROWTH_CAP_LEVELS = 4;
/** The repeat: the cube's own side, µm. */
export const CHROMATIN_TILE_UM = 1;
/** Tiles nearer than this are culled chunk by chunk; farther ones draw whole. */
export const CHROMATIN_CHUNK_CULL_UM = 3;
/** How much chromatin, µm along the sight line, may lie in front of a tile's nearest point before
 * the tile is taken as hidden and not drawn (`chromatinDepthTo`): 72 630 discs of 12 nm a µm³ leave
 * a free path of about 0.15 µm, so 1.5 µm is about ten of them; the envelope's dark inner wall
 * stands in for what lies deeper [M]. */
export const CHROMATIN_SEEN_DEPTH_UM = 1.5;
/** Over-keeps a box against the frustum by an item's largest grown half extent, µm. */
export const CHROMATIN_CULL_MARGIN_UM = 0.25;
/** The envelope mask's voxel, µm. */
export const CHROMATIN_MASK_VOXEL_UM = 0.1;
/** Draw codes in `baseVertex / CHROMATIN_CORNERS` (item.wesl): log2 of the items per chunk below
 * CHROMATIN_WHOLE_TILE_FIRST, the whole-tile family from there, at CHROMATIN_WHOLE_TILE_ZERO plus its
 * level (levels down to −16: a tile keeping one chunk in 65536). */
export const CHROMATIN_CORNERS = 4;
export const CHROMATIN_WHOLE_TILE_FIRST = 16;
export const CHROMATIN_WHOLE_TILE_ZERO = 32;
/** An entry packs its tile slot over its chunk. */
export const CHROMATIN_ENTRY_CHUNK_BITS = 16;
