/** Apparent diameter (px) at which a planet, moon or craft draws resolved instead of as a
 * glint, carried on their seed records as `resolvePx`. By this size the glint has eased to the
 * disc's radiance (`bodyGlintBrightness`), so the light matches when the sphere or mesh takes
 * over; the shape still steps from soft dot to hard-edged disc. */
export const BODY_GLINT_MAX_PX = 3;
