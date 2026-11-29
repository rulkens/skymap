/** The chromatin's display colours, sRGB: a mauve apart from every cell part's colour
 * (CELL_PALETTE) and the plum nucleus film it sits in, for the histone protein; the machines a yellow
 * beside it. */
export const CHROMATIN_COLOUR = '#9A4A78';
export const CHROMATIN_MACHINE_COLOUR = '#F7D154';
/** The DNA, wound on the histones and running on as linker: a lilac, about twice the
 * protein's luminance, cooler than the dense bodies' pink (#EE78A8) and far lighter than the nucleus
 * film (#84486A), and no rival to the machines' yellow. */
export const CHROMATIN_DNA_COLOUR = '#A68DBA';
/** The envelope's inner wall while the chromatin shows: a dark wine, standing for the depth of
 * chromatin behind the drawn items, so gaps between them read as deeper, not as skin. */
export const CHROMATIN_WALL_COLOUR = '#4A1E2A';
/** The nucleus's haze toward that wall (retinalCells/chromatin/fragment.wesl `fogged`): the
 * chromatin depth along the sight line, nm, that keeps 1/e of an item's own colour. A third of the
 * seen depth (CHROMATIN_SEEN_DEPTH_UM), so the thinning past the full-detail distance happens
 * under ~85 % haze [A]. */
export const CHROMATIN_FOG_LENGTH_NM = 500;
