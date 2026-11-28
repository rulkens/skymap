/** How far two views may differ and still be the same picture: relative eye travel, or radians.
 * It admits the 1 mrad the elevation ceiling moves a camera at the zenith (about 2 px of a 30°
 * view on a 900 px canvas), and nothing a viewer would see jump. */
export const VIEW_TOLERANCE = 2e-3;
