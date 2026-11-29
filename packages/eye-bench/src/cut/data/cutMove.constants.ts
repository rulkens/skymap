/** The longest a cut move takes: an axis switch, a flip, the cut on or off (ui-ux.md: nothing past 500 ms). */
export const CUT_MOVE_MAX_MS = 500;
/** A move's time per mm the plane travels (its turn measured on the globe's surface): a short slide
 * is quick, so a drag's first step lands at once; from 12.5 mm on a move takes the full time. */
export const CUT_MOVE_MS_PER_MM = 40;
/** A position change this soon after the last is a drag or a held key: it follows, not starts a move. */
export const CUT_STREAM_MS = 120;
