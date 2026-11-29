import type { FadeBand } from '../../../../../@types/math/FadeBand';

/** The inside light's band on the camera's distance from the eye centre, mm (light.wesl
 * `insideShare`, mirrored, eyeFadeBands parity test; the centre `EYE_MODEL_CENTRE_DEPTH_MM` behind
 * the apex): whole a mm inside the globe, gone at its radius. */
export const EYE_INSIDE_GLOBE_FADE_BAND_MM: FadeBand = { fullAt: 11.1, goneAt: 12.1 };
