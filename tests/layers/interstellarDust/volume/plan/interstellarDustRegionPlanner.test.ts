/** interstellarDustRegionPlanner — the region gates on the finest row that draws: the glow's only
 *  while it is on, or the bricks it would resolve are fetched for nothing. */

import { describe, expect, it, vi } from 'vitest';

import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { ReadyFrameContext } from '../../../../../src/@types/engine/frame/ReadyFrameContext';
import type { InterstellarDustRuntime } from '../../../../../src/layers/interstellarDust/@types/InterstellarDustRuntime';
import { interstellarDustRegionPlanner } from '../../../../../src/layers/interstellarDust/volume/plan/interstellarDustRegionPlanner';
import { initialState } from '../../../../../src/layers/interstellarDust/state/interstellarDust/initialState';

const SNAPSHOT = { nowMs: 0 } as unknown as ReadyFrameContext;
const VIEW = { drawCamPos: [0, 0, 0], drawPxPerRad: 1020, stillFrames: 0 } as unknown as FrameView;
const stateWith = (showGlow: boolean) =>
  ({
    settings: { interstellarDust: { ...initialState, showGlow, extinctionScale: 3 } },
    tier: 'large',
    frameIndex: 0,
  }) as unknown as PassState;

describe('interstellarDustRegionPlanner', () => {
  it.each([
    [false, 340], // 1020 / 3, the extinction row's scale
    [true, 510], // 1020 / 2, the half-res glow row's
  ])('with the glow %s, gates at %s px/rad', (showGlow, gatePxPerRad) => {
    const frame = vi.fn((..._args: unknown[]) => ({ draws: {}, busy: false }));
    const runtime = {
      regions: { frame },
      volume: { committed: () => ({ kind: 'ready' }) },
    } as unknown as InterstellarDustRuntime;
    interstellarDustRegionPlanner(runtime).plan(SNAPSHOT, [VIEW], stateWith(showGlow), 1);
    expect(frame.mock.calls[0]![2]).toBe(gatePxPerRad);
  });
});
