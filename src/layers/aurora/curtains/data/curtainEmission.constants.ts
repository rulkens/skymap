// The curtains' light. Following the paper (section 3.3): green above, a purple lower fringe, each
// an emission line taken through CIE XYZ; and, beyond the paper, the diffuse red layer high above
// them. The line choice is standard auroral spectroscopy; the fringe's mix and the brightness
// scale are picked by eye, not measured.

/** Atomic oxygen's green line, nm. */
export const GREEN_LINE_NM = 557.7;
/** Atomic oxygen's red line, nm: the high, diffuse layer. */
export const RED_LINE_NM = 630.0;
/** The fringe: molecular nitrogen's blue-violet band head and its red band, nm, with their mix. */
export const FRINGE_BLUE_LINE_NM = 427.8;
export const FRINGE_RED_LINE_NM = 670;
export const FRINGE_RED_SHARE = 0.35;

/** Linear HDR radiance per km of path where flux, strength and deposition are all 1. Not a
 *  physical unit: set so a curtain seen from orbit reads clearly without saturating at the limb. */
export const CURTAIN_INTENSITY = 0.3;
