import type { FadeBand } from '../../../../../src/@types/math/FadeBand';

/** CELLS_FADE_BAND_MM — the cells' approach band, mm of the camera from the ganglion nucleus: none
 * at the fovea's 2.8 mm arrival, whole by 2 mm (`fadeBand`, a recede fade). The app's presentation
 * system takes the same two edges as an `EntryBand`'s `out: [fullAt, goneAt]`, in Mpc, from the
 * cells' anchor. */
export const CELLS_FADE_BAND_MM: FadeBand = { fullAt: 2, goneAt: 2.8 };
