import type { FadeBand } from '../../../../../@types/math/FadeBand';

/** The fovea's capillary net's band, mm of the camera from the retina point (retina.wesl
 * `foveaCapillaries`, mirrored, eyeFadeBands parity test): whole within 3 mm, where the scan's
 * 2.8 mm fill most of the view, gone past 8. */
export const EYE_CAPILLARY_NEAR_FADE_BAND_MM: FadeBand = { fullAt: 3, goneAt: 8 };
