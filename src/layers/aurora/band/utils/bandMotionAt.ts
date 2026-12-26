import type { BandMotion } from '../@types/BandMotion';

/**
 * The band-scale motion at a time: the folds wind up and unwind (played forward then back, so
 * nothing jumps) as the pattern slides round the oval. The speeds are illustration.
 *
 * @param simSeconds any epoch; only differences matter
 * @param tileKm the band pattern's periodic length
 */
const SWING_SECONDS = 720;
const DRIFT_KM_PER_SECOND = 0.08;

/**
 * the band-scale motion as a pure function of simulation time, like the pleats'
 * `curtainLoopAt` but over minutes: the folds wind up and unwind again (the stages are played
 * forward, then back, so there is no jump and no second read to cross-fade), while the whole
 * pattern slides slowly round the oval. Both speeds are illustration.
 *
 * @param simSeconds any epoch; only differences matter
 *  @param tileKm the band pattern's periodic length
 */
export function bandMotionAt(simSeconds: number, tileKm: number): BandMotion {
  const turn = simSeconds / SWING_SECONDS - Math.floor(simSeconds / SWING_SECONDS);
  const drift = (simSeconds * DRIFT_KM_PER_SECOND) / tileKm;
  return { swing: 1 - Math.abs(2 * turn - 1), driftTiles: drift - Math.floor(drift) };
}
