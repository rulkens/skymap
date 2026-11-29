import type { FadeBand } from '../../../../../@types/math/FadeBand';

/** The inside light's band on the camera's eye-frame z, mm (light.wesl `insideShare`, mirrored,
 * eyeFadeBands parity test): whole from the pupil's plane (optics.wesl `IRIS_MEAN_Z`), gone at the
 * cornea's back. */
export const EYE_INSIDE_Z_FADE_BAND_MM: FadeBand = { fullAt: -4.05, goneAt: -0.5 };
