import { COARSEST_SWEEPS, POST_SWEEPS, PRE_SWEEPS } from '../data/bandBake.constants';

/**
 * Which of a level's two buffers holds it after a V-cycle from `depth` that found it in `held`:
 * every sweep flips it, and so does the correction handed up from a coarser level.
 */
export function pressureCycleHeld(depth: number, levelCount: number, held: 0 | 1): 0 | 1 {
  const flips = depth === levelCount - 1 ? COARSEST_SWEEPS : PRE_SWEEPS + 1 + POST_SWEEPS;
  return ((held + flips) % 2) as 0 | 1;
}
