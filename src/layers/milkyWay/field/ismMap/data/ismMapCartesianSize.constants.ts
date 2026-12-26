/**
 * Side length of the cartesian re-bake of the packed map. Trade: ~15 pc/texel flat across the
 * square, against the log-polar map's r-proportional 4-37 pc/texel, so finer beyond about a
 * third of the disc radius and coarser near the centre. If the centre visibly softens, the fix is
 * a two-level cascade, not a blanket resolution bump.
 */
export const ISM_MAP_CARTESIAN_SIZE = 2048;
