import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';

/** CHAIN_WINDOW_REACH — how far round the chain's path, off the line of sight, the retina is left
 * undrawn, mm: within 150 µm (the ganglion dendrites reach ~28 µm from the nucleus, the neighbour
 * chains ~47 µm from the path); the inner layers within 1 mm; only 15 µm behind the path, so the
 * tissue past the cells stays a backdrop [M]. */
export const CHAIN_WINDOW_REACH: Pick<
  NonNullable<EyeDrawFlags['tissueWindow']>,
  'openMm' | 'clearMm' | 'behindMm'
> = { openMm: 0.15, clearMm: 1, behindMm: 0.015 };
