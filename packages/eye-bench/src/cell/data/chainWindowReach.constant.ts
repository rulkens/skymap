import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';

/** CHAIN_WINDOW_REACH — how far round the chain's path, off the line of sight, the retina turns
 * see-through, mm: open within 30 µm (the ganglion dendrites reach ~28 µm from the nucleus), shut
 * from 150 µm, a ramp wide enough that the edge does not read as a line against the dark floor;
 * the inner layers clear within 1 mm; only 15 µm behind the path, so the tissue past the cells
 * stays a backdrop [M]. */
export const CHAIN_WINDOW_REACH: Pick<
  NonNullable<EyeDrawFlags['tissueWindow']>,
  'openMm' | 'closedMm' | 'clearMm' | 'behindMm'
> = { openMm: 0.03, closedMm: 0.15, clearMm: 1, behindMm: 0.015 };
