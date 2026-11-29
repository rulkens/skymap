/** The tone attribute: four snorm8 per vertex (lightness, chroma, hue, synapse), the shader's
 * `tone` (retinalCells/cell/tone.wesl); 127 is ±1. */
export const TONE_BYTES_PER_VERTEX = 4;
export const TONE_SNORM_MAX = 127;
/** A piece's tone hashes its centroid on this grid, so a rebake that keeps a piece in place keeps
 * its tone even when the pieces are renumbered. */
export const PIECE_TONE_GRID_UM = 0.05;
/** The slow drift's lattice over a one-piece cell: about a soma across (surface study). */
export const DRIFT_CELL_UM = 8;
/** A synapse patch's radius round an annotated point: about an active zone and its rim [M]. */
export const SYNAPSE_PATCH_RADIUS_UM = 0.5;
