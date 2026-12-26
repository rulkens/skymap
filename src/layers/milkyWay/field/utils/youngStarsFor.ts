import type { YoungStarsLanes } from '../header/@types/YoungStarsLanes';
import type { FieldHostTuning } from '../host/@types/FieldHostTuning';
import type { FieldState } from '../stages/@types/FieldState';
import { areaWeightedMeanIsmMapChannel } from '../ismMap/utils/areaWeightedMeanIsmMapChannel';

/**
 * `1 / (area-weighted mean of pow(stars, gamma))` off the CPU copy of the map. No copy yet, or a
 * mean of 0 (quiet disc, cleared tracer), gives 1: the identity multiplier, which
 * youngFragment.wesl only reaches behind a component's `starsWeight > 0`. Memoised on (map
 * identity, gamma) because gamma is a live knob that moves between landings.
 */
export function youngStarsFor(state: FieldState, tuning: FieldHostTuning): YoungStarsLanes {
  // `?? 1`: a preset saved before `youngStars.contrast` existed has no such key; 1 is gamma's identity.
  const gamma = tuning.field.hii.youngStars?.contrast ?? 1;
  const map = state.ismCopy.current();
  const cached = state.youngMean;
  if (cached && Object.is(cached.map, map) && cached.gamma === gamma) {
    return { contrastGamma: gamma, invMeanNorm: cached.invMeanNorm };
  }
  const shapedMean = map
    ? areaWeightedMeanIsmMapChannel(map, (texel) => Math.pow(Math.max(texel.stars, 0), gamma))
    : 0;
  const invMeanNorm = shapedMean > 0 ? 1 / shapedMean : 1;
  state.youngMean = { map, gamma, invMeanNorm };
  return { contrastGamma: gamma, invMeanNorm };
}
