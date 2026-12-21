import type { SatelliteSweep } from '../../sweep/@types/SatelliteSweep';

// Pure in the sweep, which never changes once landed: one O(n) pass per sweep, not per frame.
const counts = new WeakMap<SatelliteSweep, number>();

/** How many satellites of `sweep` are valid, i.e. how many instances `uploadSatelliteSweep` wrote. */
export function liveSatelliteCount(sweep: SatelliteSweep): number {
  let live = counts.get(sweep);
  if (live === undefined) {
    live = 0;
    for (let k = 0; k < sweep.valid.length; k++) live += sweep.valid[k]!;
    counts.set(sweep, live);
  }
  return live;
}
