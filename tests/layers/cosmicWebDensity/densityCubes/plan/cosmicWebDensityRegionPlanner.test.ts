import { fake } from '../../../../helpers/fake';
import { describe, it, expect, vi } from 'vitest';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { ReadyFrameContext } from '../../../../../src/@types/engine/frame/ReadyFrameContext';
import type { CosmicWebDensityRuntime } from '../../../../../src/layers/cosmicWebDensity/@types/CosmicWebDensityRuntime';
import { cosmicWebDensityRegionPlanner } from '../../../../../src/layers/cosmicWebDensity/densityCubes/plan/cosmicWebDensityRegionPlanner';
import { INITIAL_SETTINGS } from '../../../../../src/state/settings/initialSettings';

const SNAPSHOT = fake<ReadyFrameContext>({ nowMs: 0, focusBlend: 0, focusPickId: null });
const STATE = fake<PassState>({ settings: INITIAL_SETTINGS, tier: 'large', frameIndex: 7 });
const FADE = { mcpm: 1, 'mcpm-2mrs': 0, 'mcpm-workbench': 0 };
const view = (stillFrames: number) =>
  fake<FrameView>({ drawCamPos: [0, 0, 0], drawPxPerRad: 1020, stillFrames });

describe('cosmicWebDensityRegionPlanner', () => {
  it('a busy region holds loading only at rest', () => {
    const frame = vi.fn(() => ({ draws: {}, busy: true }));
    const committed = () => ({ kind: 'ready' as const });
    const runtime = fake<CosmicWebDensityRuntime>({
      regions: { frame },
      slots: {
        mcpm: { committed },
        'mcpm-2mrs': { committed },
        'mcpm-workbench': { committed },
      },
    });
    const planner = cosmicWebDensityRegionPlanner(runtime);

    const moving = planner.plan(SNAPSHOT, [view(0)], STATE, FADE);
    expect(moving).toMatchObject({ awake: true, loading: false });
    const still = planner.plan(SNAPSHOT, [view(3)], STATE, FADE);
    expect(still).toMatchObject({ awake: true, loading: true });
    // The handed-0 field and the scfd workbench cube want no region; MCPM at large's K.
    expect(frame).toHaveBeenLastCalledWith(new Map([['mcpm', 8]]), [0, 0, 0], 340, 7, 0);
  });
});
