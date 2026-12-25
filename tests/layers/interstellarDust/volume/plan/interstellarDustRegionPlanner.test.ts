import { fake } from '../../../../helpers/fake';
/** interstellarDustRegionPlanner — the region gates on the row the view draws: the extinction row's
 *  or the half-res volume row's, never the one at rest, or its bricks are fetched for nothing. */

import { describe, expect, it, vi } from 'vitest';

import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { ReadyFrameContext } from '../../../../../src/@types/engine/frame/ReadyFrameContext';
import type { InterstellarDustRuntime } from '../../../../../src/layers/interstellarDust/@types/InterstellarDustRuntime';
import type { InterstellarDustView } from '../../../../../src/layers/interstellarDust/@types/InterstellarDustView';
import { interstellarDustRegionPlanner } from '../../../../../src/layers/interstellarDust/volume/plan/interstellarDustRegionPlanner';
import { initialState } from '../../../../../src/layers/interstellarDust/state/interstellarDust/initialState';

const SNAPSHOT = fake<ReadyFrameContext>({ nowMs: 0 });
const VIEW = fake<FrameView>({ drawCamPos: [0, 0, 0], drawPxPerRad: 1020, stillFrames: 0 });
const stateWith = (view: InterstellarDustView) =>
  fake<PassState>({
    settings: {
      interstellarDust: {
        ...initialState,
        view,
        extinction: { ...initialState.extinction, scale: 1 },
      },
    },
    tier: 'large',
    frameIndex: 0,
  });

describe('interstellarDustRegionPlanner', () => {
  it.each([
    ['extinction', 1020], // 1020 / 1, the extinction row's scale
    ['glow', 510], // 1020 / 2, the half-res volume row's
    ['density', 510],
  ] as const)('in the %s view, gates at %s px/rad', (view, gatePxPerRad) => {
    const frame = vi.fn((..._args: unknown[]) => ({ draws: {}, busy: false }));
    const runtime = {
      regions: { frame },
      volume: { committed: () => ({ kind: 'ready' }) },
    } as unknown as InterstellarDustRuntime;
    interstellarDustRegionPlanner(runtime).plan(SNAPSHOT, [VIEW], stateWith(view), 1);
    expect(frame.mock.calls[0]![2]).toBe(gatePxPerRad);
  });
});
