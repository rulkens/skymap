import type { EyeTissueWindow } from '../../../../@types/eye/EyeTissueWindow';
import placement from './chainPlacement.json';

/** CHAIN_WINDOW_REACH — how far round the chain's path, off the line of sight, the retina is left
 * undrawn, mm: `openMm` is the cell pipeline's, 10 µm past the farthest ghost chain vertex from the
 * path (`chainPlacement.json`; wider costs GPU time, so it grows only as the rings need); the surface
 * easing to the floor's look over the 90 µm past it; the inner layers within 1 mm; only 15 µm behind
 * the path, so the tissue past the cells stays a backdrop [M]. */
export const CHAIN_WINDOW_REACH: Pick<
  EyeTissueWindow,
  'openMm' | 'rimMm' | 'clearMm' | 'behindMm'
> = { openMm: placement.windowOpenMm, rimMm: 0.09, clearMm: 1, behindMm: 0.015 };
