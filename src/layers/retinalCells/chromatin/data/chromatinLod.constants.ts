/** The chromatin's tiles and levels of detail (`planChromatinDraw`, retinalCells/chromatin/item.wesl).
 * An item farther than FULL_DETAIL_NM is kept with chance (FULL_DETAIL_NM / d)² and grows by
 * d / FULL_DETAIL_NM, so the cover per solid angle stays the same, up to GROWTH_CAP_LEVELS
 * doublings; past that the items only thin. Values picked by eye [M]. */
export const CHROMATIN_FULL_DETAIL_NM = 1000;
export const CHROMATIN_GROWTH_CAP_LEVELS = 4;
/** A thinned item shrinks away over this last share of the items kept (item.wesl FADE_SHARE); the
 * share kept is widened by it, so nothing shrinks closer than CHROMATIN_FULL_DETAIL_NM. */
export const CHROMATIN_THIN_FADE_SHARE = 0.25;
/** The repeat: the cube's own side, µm. */
export const CHROMATIN_TILE_UM = 1;
/** A nucleosome nearer than the first is drawn as its 1KX5 mesh, which turns into the painted
 * ellipsoid by the second, nm (retinalCells/chromatin/vertex.wesl's DETAIL_NEAR_NM, DETAIL_FAR_NM):
 * ~120 px across there on a 3200 px canvas, and a cap on the mesh draw's instances [A]. */
export const CHROMATIN_MESH_NM: readonly [number, number] = [150, 300];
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
/** Far off (past the full-detail distance) the chromatin keeps all its items against the envelope
 * or the nucleolus, easing to INTERIOR_KEEP of them RIM_UM in (`buildRimKeep`): the
 * heterochromatin against the lamina and round the nucleolus. ChromEMT measures 37-52 % chromatin
 * by volume at the envelope against 12-21 % inside (Ou 2017, airway cells); cryo-ET finds a ~50 nm
 * nucleosome-packed layer under it (human T cells, bioRxiv 10.1101/2025.04.09.647790), the wider
 * heterochromatin zone reaching some hundreds of nm. A ganglion nucleus is large and pale, so the
 * low end of the ratio, about 2 [V]; the 0.3 µm reach is my choice inside the measured range [A]. */
export const CHROMATIN_RIM_UM = 0.3;
export const CHROMATIN_INTERIOR_KEEP = 0.5;
/** Draw codes in `baseVertex / CHROMATIN_CORNERS` (item.wesl): log2 of the items per chunk below
 * CHROMATIN_WHOLE_TILE_FIRST, the whole-tile family from there, at CHROMATIN_WHOLE_TILE_ZERO plus its
 * level (levels down to −16: a tile keeping one chunk in 65536). */
export const CHROMATIN_CORNERS = 4;
export const CHROMATIN_WHOLE_TILE_FIRST = 16;
export const CHROMATIN_WHOLE_TILE_ZERO = 32;
/** An entry packs its tile slot over its chunk. */
export const CHROMATIN_ENTRY_CHUNK_BITS = 16;
