import { degToRad } from '../../../src/utils/math/degToRad';

// Lengths are in working-image pixels or disc radii; fitted on the tuning half.

export const FINDER_SIZE = 600; // longer side
export const FINDER_SKY_QUANTILE = 0.03;
/** Separates stars and knots; a share of the longer side. */
export const FINDER_STAR_RADIUS = 0.01;
/** A star or knot: opening residual this share of the light under it. */
export const FINDER_STAR_CONTRAST = 0.35;
export const FINDER_STAR_NOISE = 4;

// Ring radii, disc radii, in log steps to 1.
export const RING_FIRST = 0.03;
export const RING_COUNT = 48;

export const BAR_PHASE_TOLERANCE = degToRad(12);
export const BAR_END_SHARE = 0.65; // of the peak amplitude
export const BAR_MAX_RADIUS = 0.6;

/** Shares of the nucleus' brightness; the other level is in sky noise. */
export const DISC_PEAK_LEVELS = [0.02, 0.06] as const;
export const DISC_NOISE_LEVEL = 12;
/** Over the geometric mean of the faint and noise isophotes' semi-majors. */
export const DISC_RADIUS_GAIN = 1.02;

// In the order of the type classifier's rows.
export const TYPE_CLASSES = ['elliptical', 'lenticular', 'spiral', 'irregular'] as const;
/** Elliptical against lenticular is 'unsure' while the weaker holds this share of the two. */
export const TYPE_UNSURE_SHARE = 0.3;
export const BAR_MIN_AXIS_RATIO = 0.35; // flatter hides a bar
/** Flatter than this, ovals and inner spirals pass for bars. Set on EFIGI. */
export const BAR_INCLINED_AXIS_RATIO = 0.55;
export const BAR_INCLINED_MIN_ODDS = 0.65;
/** A thin feature along the major axis is a tilted inner disc or ring (M104), not a bar. */
export const INNER_DISC_MINORNESS = -0.8;
export const INNER_DISC_ELONGATION = 0.6;
export const INNER_DISC_PENALTY = 0.3;

/** `discToPhoto`'s alignment for the disc's own plane. */
export const UNTURNED = { rotationDeg: 0, scale: 1 } as const;

/** The frame type, bar and bulge are judged in: disc radius in pixels, half width in radii. */
export const STANDARD_RADIUS = 110;
export const STANDARD_HALF_WIDTH = 1.45;
/** The disc's median as a share of the peak; 0 leaves the stretch. */
export const STANDARD_MEDIAN = 0.12;
