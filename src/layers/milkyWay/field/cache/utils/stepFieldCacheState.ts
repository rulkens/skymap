import type { FieldCacheAdvance } from '../@types/FieldCacheAdvance';
import type { FieldCacheKey } from '../@types/FieldCacheKey';
import type { FieldCacheState } from '../@types/FieldCacheState';
import type { FieldCacheStep } from '../@types/FieldCacheStep';

import { FIELD_CACHE_SETTLE_FRAMES } from '../data/fieldCacheSettleFrames';
import { FIELD_CACHE_TIERS } from '../data/fieldCacheTiers';
import { distance3 } from '../../../../../utils/math/distance3';

function sameSizes(a: FieldCacheKey, b: FieldCacheKey): boolean {
  return FIELD_CACHE_TIERS.every((tier) => a.faceSizes[tier] === b.faceSizes[tier]);
}

function sameKey(a: FieldCacheKey, b: FieldCacheKey, tolerance: number): boolean {
  return (
    a.contentRevision === b.contentRevision &&
    sameSizes(a, b) &&
    distance3(a.eye, b.eye) <= tolerance &&
    a.headers.length === b.headers.length &&
    a.headers.every((lane, i) => Object.is(lane, b.headers[i]))
  );
}

/**
 * stepFieldCacheState — one frame of the direction cache's life, as a value.
 * While `wanted` matches the cubes' key it builds the next step, then serves.
 * Anything else makes the cubes stale: nothing builds or serves until one key
 * has held for the settle frames, so a moving eye costs a comparison and no
 * GPU work. `steps` must stay the same list from a build's first step to its
 * last. `wanted` null is forced direct and drops the cubes.
 */
export function stepFieldCacheState(
  state: FieldCacheState,
  input: {
    readonly wanted: FieldCacheKey | null;
    readonly steps: readonly FieldCacheStep[];
    readonly tolerance: number;
  },
): FieldCacheAdvance {
  const { wanted, steps, tolerance } = input;
  if (wanted === null) {
    return {
      state: { key: null, built: 0, candidate: null, stillFrames: 0 },
      build: null,
      served: false,
      reallocate: false,
      wake: 'none',
    };
  }

  if (state.key !== null && state.built > 0 && sameKey(state.key, wanted, tolerance)) {
    const build = steps[state.built] ?? null;
    const built = state.built + (build ? 1 : 0);
    const served = built >= steps.length;
    return {
      state: { key: state.key, built, candidate: null, stillFrames: 0 },
      build,
      served,
      reallocate: false,
      wake: served ? 'none' : 'converging',
    };
  }

  const held = state.candidate !== null && sameKey(state.candidate, wanted, tolerance);
  const candidate = held ? state.candidate! : wanted;
  const stillFrames = held ? state.stillFrames + 1 : 0;
  const first = steps[0];
  if (stillFrames < FIELD_CACHE_SETTLE_FRAMES || first === undefined) {
    const waiting = held ? 'converging' : 'restarted';
    return {
      state: { key: state.key, built: 0, candidate, stillFrames },
      build: null,
      served: false,
      reallocate: false,
      // Nothing to build is nothing to wait for.
      wake: first === undefined ? 'none' : waiting,
    };
  }
  return {
    state: { key: candidate, built: 1, candidate: null, stillFrames: 0 },
    build: first,
    served: steps.length === 1,
    reallocate: state.key === null || !sameSizes(state.key, candidate),
    wake: steps.length === 1 ? 'none' : 'converging',
  };
}
