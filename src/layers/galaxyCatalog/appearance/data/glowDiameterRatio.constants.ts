/**
 * How many true diameters the soft glow looks across: the radius where the procedural disc's
 * profile (`proceduralDisks/fragment.wesl`) falls to 7% of its centre, half way out on a quad
 * of four diameters. A survey photo's galaxy is magnified to it. Bright galaxies saturate and
 * look wider still.
 */
export const GLOW_DIAMETER_RATIO = 2;
