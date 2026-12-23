import { degToRad } from '../../../src/utils/math/degToRad';

/** Lengths are in pixels of the working image or in disc radii; fitted on the tuning half. */

/** Longer side of the working image. */
export const FINDER_SIZE = 600;
/** Sky is this quantile of the image. */
export const FINDER_SKY_QUANTILE = 0.03;
/** Opening radius that separates stars and knots, as a share of the longer side. */
export const FINDER_STAR_RADIUS = 0.01;
/** A pixel is a star or knot when its opening residual is this share of the light under it. */
export const FINDER_STAR_CONTRAST = 0.35;
export const FINDER_STAR_NOISE = 4;

/** Ring radii, disc radii: log steps from the first to 1. */
export const RING_FIRST = 0.03;
export const RING_COUNT = 48;

export const BAR_PHASE_TOLERANCE = degToRad(12);
/** The bar runs while the amplitude holds this share of its peak. */
export const BAR_END_SHARE = 0.65;
export const BAR_MAX_RADIUS = 0.6;

/** Isophote levels: shares of the nucleus' brightness, and a multiple of the sky noise. */
export const DISC_PEAK_LEVELS = [0.02, 0.06] as const;
export const DISC_NOISE_LEVEL = 12;
/** Outer radius over the geometric mean of the faint and noise isophotes' semi-major axes. */
export const DISC_RADIUS_GAIN = 1.02;

/** The order of the type classifier's rows. */
export const TYPE_CLASSES = ['elliptical', 'lenticular', 'spiral', 'irregular'] as const;
/** Elliptical against lenticular is 'unsure' while the weaker holds this share of the two. */
export const TYPE_UNSURE_SHARE = 0.3;
/** Flatter than this a bar is hidden in the line of sight. */
export const BAR_MIN_AXIS_RATIO = 0.35;
/**
 * Below this b/a, ovals and inner spirals pass for bars, so the odds must be higher. Set on the
 * EFIGI tune cutouts.
 */
export const BAR_INCLINED_AXIS_RATIO = 0.55;
export const BAR_INCLINED_MIN_ODDS = 0.65;
/**
 * A thin feature lying along the major axis is an inner disc or ring tilted more than the
 * outer light (dust discs in lenticulars, M104's ring), not a bar.
 */
export const INNER_DISC_MINORNESS = -0.8;
export const INNER_DISC_ELONGATION = 0.6;
export const INNER_DISC_PENALTY = 0.3;

/** `discToPhoto`'s alignment for the disc's own plane. */
export const UNTURNED = { rotationDeg: 0, scale: 1 } as const;

/**
 * The frame every photo is measured in before type, bar and bulge are judged: the disc radius
 * is this many pixels and the frame this many radii either side, whatever the photo's size.
 */
export const STANDARD_RADIUS = 110;
export const STANDARD_HALF_WIDTH = 1.45;
/** The median inside the disc is brought to this share of the peak; 0 leaves the stretch. */
export const STANDARD_MEDIAN = 0.12;
