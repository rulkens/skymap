import { fake } from '../../helpers/fake';
/**
 * flow's `flowPlanner` — reconciles the sim against the live
 * settings (a mode change arms a reseed), and votes: awake while its handed value is above 0 and the cube is
 * loaded (the switch alone decides nothing), never settling.
 */
import { describe, it, expect } from 'vitest';
import { createFlowSim } from '../../../src/layers/flow/streamlines/utils/createFlowSim';
import { flowPlanner } from '../../../src/layers/flow/frame';
import type { FlowRuntime } from '../../../src/layers/flow/@types/FlowRuntime';
import type { PassState } from '../../../src/@types/engine/frame/PassState';
import type { ReadyFrameContext } from '../../../src/@types/engine/frame/ReadyFrameContext';
import type { FrameView } from '../../../src/@types/engine/frame/FrameView';

function committedSlot(loaded: boolean) {
  return { committed: () => (loaded ? { kind: 'ready' as const, value: undefined } : null) };
}

function makeRuntime(loaded: boolean): FlowRuntime {
  return fake<FlowRuntime>({ sim: createFlowSim(), slot: committedSlot(loaded) });
}

function stateStub(enabled = true): PassState {
  return fake<PassState>({ settings: { flow: { enabled, mode: 'advect', count: 4 } } });
}

const snapshotStub = {} as ReadyFrameContext;
const viewsStub = [{} as FrameView];

describe('flow frame planner', () => {
  it('arms a reseed when the mode changes between calls, not on the first call', () => {
    const runtime = makeRuntime(true);
    flowPlanner(runtime).plan(snapshotStub, viewsStub, stateStub(true), 1);
    expect(runtime.sim.reseed.consume()).toBe(false);
    const next = fake<PassState>({
      settings: { flow: { enabled: true, mode: 'streamline', count: 4 } },
    });
    flowPlanner(runtime).plan(snapshotStub, viewsStub, next, 1);
    expect(runtime.sim.reseed.consume()).toBe(true);
  });

  it('votes awake exactly while the handed value is above 0 AND the cube is loaded', () => {
    const awake = (loaded: boolean, fade: number, enabled = true) =>
      flowPlanner(makeRuntime(loaded)).plan(snapshotStub, viewsStub, stateStub(enabled), fade)
        .awake;
    expect(awake(true, 1)).toBe(true);
    expect(awake(false, 1)).toBe(false);
    expect(awake(true, 0)).toBe(false);
    // Switched off but still fading out: the frame loop must keep ticking the fade.
    expect(awake(true, 0.4, false)).toBe(true);
  });

  it('never votes settling — flow draws in no capture roster, so a sky bake stays valid', () => {
    expect(
      flowPlanner(makeRuntime(true)).plan(snapshotStub, viewsStub, stateStub(), 1).settling,
    ).toBe(false);
  });
});
