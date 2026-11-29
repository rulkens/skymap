import type { FadeBand } from '../../../../@types/math/FadeBand';

/** A clear surface's approach band, mm of the camera from the surface point (clip.wesl
 * `nearPresence`, mirrored, eyeFadeBands parity test): gone before the bench's 0.05 mm near plane
 * would cut it, and its reflection and shading with it. */
export const EYE_NEAR_FADE_BAND_MM: FadeBand = { fullAt: 0.6, goneAt: 0.1 };
