import { describe, expect, it } from 'vitest';

import type { FieldCacheKey } from '../../../../../../src/layers/milkyWay/field/cache/@types/FieldCacheKey';
import type { FieldCacheState } from '../../../../../../src/layers/milkyWay/field/cache/@types/FieldCacheState';
import type { FieldCacheStep } from '../../../../../../src/layers/milkyWay/field/cache/@types/FieldCacheStep';
import { FIELD_CACHE_SETTLE_FRAMES } from '../../../../../../src/layers/milkyWay/field/cache/data/fieldCacheSettleFrames';
import { stepFieldCacheState } from '../../../../../../src/layers/milkyWay/field/cache/utils/stepFieldCacheState';

const TOLERANCE = 1e-3;
const EMPTY: FieldCacheState = { key: null, built: 0, candidate: null, stillFrames: 0 };
const WHOLE = { from: 0, to: 1 };
const STEPS: readonly FieldCacheStep[] = [
  { face: 0, tier: 'dustMap', span: WHOLE },
  { face: 0, tier: 'field', span: { from: 0, to: 0.5 } },
  { face: 0, tier: 'field', span: { from: 0.5, to: 1 } },
  { face: 1, tier: 'dustMap', span: WHOLE },
];

const keyAt = (x: number, patch: Partial<FieldCacheKey> = {}): FieldCacheKey => ({
  eye: [x, 0, 0],
  faceSizes: { dustMap: 870, field: 725, dig: 1087 },
  contentRevision: 7,
  headers: new Float32Array([1, 2, 3]),
  ...patch,
});

/** Feed `wanted` once per frame; returns each frame's advance. */
function run(state: FieldCacheState, wanted: readonly (FieldCacheKey | null)[]) {
  const advances = [];
  let current = state;
  for (const key of wanted) {
    const advance = stepFieldCacheState(current, {
      wanted: key,
      steps: STEPS,
      tolerance: TOLERANCE,
    });
    advances.push(advance);
    current = advance.state;
  }
  return advances;
}

const frames = (count: number, key: FieldCacheKey): FieldCacheKey[] =>
  Array.from({ length: count }, () => key);

/** A cache served at `keyAt(0)`. */
const served = (): FieldCacheState =>
  run(EMPTY, frames(FIELD_CACHE_SETTLE_FRAMES + STEPS.length, keyAt(0))).at(-1)!.state;

describe('stepFieldCacheState', () => {
  it('builds every step in order, one per call, then serves', () => {
    const advances = run(EMPTY, frames(FIELD_CACHE_SETTLE_FRAMES + STEPS.length + 2, keyAt(0)));
    const settling = advances.slice(0, FIELD_CACHE_SETTLE_FRAMES);
    expect(settling.every((a) => a.build === null && !a.served)).toBe(true);

    const building = advances.slice(FIELD_CACHE_SETTLE_FRAMES, FIELD_CACHE_SETTLE_FRAMES + 4);
    expect(building.map((a) => a.build)).toEqual(STEPS);
    expect(building.map((a) => a.reallocate)).toEqual([true, false, false, false]);
    // The frame that submits the last step already resamples complete cubes.
    expect(building.map((a) => a.served)).toEqual([false, false, false, true]);

    const after = advances.slice(FIELD_CACHE_SETTLE_FRAMES + 4);
    expect(after.every((a) => a.build === null && a.served)).toBe(true);
  });

  it('neither builds nor serves while the eye moves more than the tolerance per frame', () => {
    const moving = Array.from({ length: 40 }, (_unused, i) => keyAt(i * 2 * TOLERANCE));
    const advances = run(served(), moving.slice(1));
    expect(advances.every((a) => a.build === null && !a.served)).toBe(true);
  });

  it('starts over when the revision, a face size or a header lane moves, and keeps serving inside the tolerance', () => {
    const inside = run(served(), frames(3, keyAt(0.5 * TOLERANCE)));
    expect(inside.every((a) => a.served && a.build === null)).toBe(true);

    const moved: readonly Partial<FieldCacheKey>[] = [
      { contentRevision: 8 },
      { faceSizes: { dustMap: 870, field: 726, dig: 1087 } },
      { headers: new Float32Array([1, 2, 4]) },
    ];
    for (const patch of moved) {
      const advances = run(served(), frames(FIELD_CACHE_SETTLE_FRAMES + 1, keyAt(0, patch)));
      expect(advances.slice(0, -1).every((a) => a.build === null && !a.served)).toBe(true);
      const restart = advances.at(-1)!;
      expect(restart.build).toEqual(STEPS[0]);
      // Only a moved face size needs new textures.
      expect(restart.reallocate).toBe('faceSizes' in patch);
    }
  });

  // A render-on-demand caller draws the next frame only while this asks: a gap stalls the build.
  it('asks for frames from the stop until it serves, and for none while direct or serving', () => {
    const moving = run(served(), [keyAt(3), keyAt(6)]);
    expect(moving.map((a) => a.wake)).toEqual(['restarted', 'restarted']);

    // The last moving frame already holds the key the stop keeps.
    const toServe = FIELD_CACHE_SETTLE_FRAMES + STEPS.length - 1;
    const stopped = run(moving.at(-1)!.state, frames(toServe, keyAt(6)));
    expect(stopped.slice(0, -1).every((a) => a.wake === 'converging')).toBe(true);
    expect(stopped.at(-1)).toMatchObject({ served: true, wake: 'none' });

    expect(run(stopped.at(-1)!.state, [keyAt(6), null]).map((a) => a.wake)).toEqual([
      'none',
      'none',
    ]);
  });

  it('drops the cubes when forced direct', () => {
    const [advance] = run(served(), [null]);
    expect(advance!.served).toBe(false);
    expect(advance!.state.key).toBeNull();
  });
});
