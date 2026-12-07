/**
 * How far (model units, 1 unit = 1.67 kpc) the eye may sit from a cache's
 * build eye and still be served: about 0.008 pc. Parallax `delta / d` stays
 * under a quarter cache texel (`2 / N`, N = 870) for the nearest structure
 * with texel-scale detail, taken as the smallest dust sigma, about 15 pc.
 */
export const FIELD_CACHE_EYE_TOLERANCE = 5e-6;
