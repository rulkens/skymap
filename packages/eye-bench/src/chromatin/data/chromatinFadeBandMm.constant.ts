import type { FadeBand } from '../../../../../src/@types/math/FadeBand';

/** CHROMATIN_FADE_BAND_MM — the chromatin's approach band, mm of the camera from the ganglion
 * nucleus (`chainRevealOf`, as the cells' own band): none from 40 µm, where the nucleus is a few
 * hundred px across and reads as one body, whole by 20 µm, where it fills most of the view; the
 * envelope turns see-through over the same band. Picked by eye from shots [M]. */
export const CHROMATIN_FADE_BAND_MM: FadeBand = { fullAt: 0.02, goneAt: 0.04 };
