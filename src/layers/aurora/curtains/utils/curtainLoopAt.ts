import type { CurtainLoop } from '../@types/CurtainLoop';

/**
 * The curtains' motion as a pure function of simulation time, so a deep link's `t=` and a
 * recording redraw the same curtains. The speeds are illustration, not measured.
 *
 * @param simSeconds any epoch; only differences matter
 * @param stripAlongKm the fluid strip's periodic length
 */
const LOOP_SECONDS = 48;
const DRIFT_KM_PER_SECOND = 0.25;

/**
 * the curtains' motion as a pure function of simulation time: no wall clock, no
 * frame count, no state kept between frames. A deep link's `t=`, `npm run shot` and the tour
 * recorder therefore draw the same curtains for the same instant. The speeds are illustration,
 * picked to read as slow rippling at real-time playback; they are not measured auroral motions.
 *
 * @param simSeconds any epoch; only differences matter
 *  @param stripAlongKm the fluid strip's periodic length
 */
export function curtainLoopAt(simSeconds: number, stripAlongKm: number): CurtainLoop {
  const firstPhase = simSeconds / LOOP_SECONDS - Math.floor(simSeconds / LOOP_SECONDS);
  const drift = (simSeconds * DRIFT_KM_PER_SECOND) / stripAlongKm;
  return {
    firstPhase,
    secondPhase: (firstPhase + 0.5) % 1,
    secondWeight: Math.abs(2 * firstPhase - 1),
    driftStrips: drift - Math.floor(drift),
  };
}
