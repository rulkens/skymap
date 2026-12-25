import { fake } from '../../helpers/fake';
import { describe, expect, it, vi } from 'vitest';

import type { FrameView } from '../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../src/@types/engine/frame/PassState';
import type { VolumeAccumulationPlan } from '../../../src/@types/rendering/VolumeAccumulationPlan';
import type { InterstellarDustRuntime } from '../../../src/layers/interstellarDust/@types/InterstellarDustRuntime';
import type { InterstellarDustSettings } from '../../../src/layers/interstellarDust/@types/InterstellarDustSettings';
// The fixture's renderers hold no device to compile on: the pipelines read ready.
vi.mock('../../../src/services/gpu/ready', () => ({ ready: () => ({}) }));
import { interstellarDustGlowAccumulationPlanner } from '../../../src/layers/interstellarDust/frame';
import { DUST_GLOW_SAMPLE_CAP_BY_TIER } from '../../../src/layers/interstellarDust/glow/data/dustGlowSampleCapByTier.constants';
import { initialState } from '../../../src/layers/interstellarDust/state/interstellarDust/initialState';

const runtime = {
  volume: { committed: () => ({ value: {}, loadedAtMs: 1 }) },
  jitterMaskSlot: { state: () => ({ kind: 'ready' }) },
  regionTextures: new Map(),
  renderer: {},
} as unknown as InterstellarDustRuntime;

const planner = interstellarDustGlowAccumulationPlanner(runtime);

const glowOn: InterstellarDustSettings = { ...initialState, enabled: true, view: 'glow' };

const step = (
  prev: VolumeAccumulationPlan | undefined,
  frameIndex: number,
  stillFrames: number,
  dust: InterstellarDustSettings = glowOn,
) => {
  const view = {
    stillFrames,
    snapshot: { plans: { get: () => ({ draws: {} }) } },
  } as unknown as FrameView;
  const state = fake<PassState>({
    tier: 'medium',
    frameIndex,
    settings: { interstellarDust: dust },
  });
  return planner.plan(view, state, prev, 1).value;
};

/** `n` frames of a still view from scratch; the last plan. */
const settle = (n: number) => {
  let prev: VolumeAccumulationPlan | undefined;
  for (let f = 0; f < n; f++) prev = step(prev, f, f + 1);
  return prev!;
};

describe('interstellarDustGlowAccumulationPlanner', () => {
  it('a still view counts up a jittered mean and stops drawing at the cap', () => {
    const cap = DUST_GLOW_SAMPLE_CAP_BY_TIER.medium;
    let prev: VolumeAccumulationPlan | undefined;
    for (let f = 0; f < cap; f++) {
      prev = step(prev, 100 + f, f + 1);
      expect(prev).toMatchObject({ sample: f + 1, draw: true, restart: f === 0 });
      expect(prev.inputs.weight).toBe(1 / (f + 1));
      expect(prev.inputs.jitterIndex).toBe(100 + f);
    }
    const held = step(prev, 100 + cap, cap + 1);
    expect(held).toMatchObject({ sample: cap, draw: false, restart: false });
  });

  it('a moving view restarts at sample 1', () => {
    const moved = step(settle(5), 5, 0);
    expect(moved).toMatchObject({ sample: 1, draw: true, restart: true });
  });

  it('a glow setting change restarts the mean', () => {
    const glow = { ...glowOn.glow, densityScale: glowOn.glow.densityScale * 0.5 };
    const changed = step(settle(5), 5, 6, { ...glowOn, glow });
    expect(changed).toMatchObject({ sample: 1, draw: true, restart: true });
  });

  // Even with identical looks: the retained row holds the other view's image.
  it('a view change restarts the mean', () => {
    const changed = step(settle(5), 5, 6, { ...glowOn, view: 'density', density: glowOn.glow });
    expect(changed).toMatchObject({ sample: 1, draw: true, restart: true });
  });
});
