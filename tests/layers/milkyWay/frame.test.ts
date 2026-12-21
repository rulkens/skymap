/**
 * milkyWayPlanner — reconciles the cloud against the live `starCount` every
 * plan while v1 is the renderer, not gated on `settings.milkyWay.enabled`, so
 * re-enabling or switching to v1 never draws a stale cloud; carries the
 * field's one plan.
 */
import { describe, it, expect, vi } from 'vitest';
import { reconcileMilkyWayCloud } from '../../../src/layers/milkyWay/cloud/utils/reconcileMilkyWayCloud';
import { milkyWayPlanner } from '../../../src/layers/milkyWay/frame';
import type { MilkyWayRuntime } from '../../../src/layers/milkyWay/@types/MilkyWayRuntime';
import type { MilkyWayRenderer } from '../../../src/layers/milkyWay/@types/MilkyWayRenderer';
import type { GalaxyFieldHost } from '../../../src/layers/milkyWay/field/host/@types/GalaxyFieldHost';
import type { FieldFramePlan } from '../../../src/layers/milkyWay/field/@types/FieldFramePlan';
import type { PassState } from '../../../src/@types/engine/frame/PassState';
import type { ReadyFrameContext } from '../../../src/@types/engine/frame/ReadyFrameContext';
import type { FrameView } from '../../../src/@types/engine/frame/FrameView';
import { createFieldHostSlot } from '../../../src/layers/milkyWay/field/host/subsystems/createFieldHostSlot';
import type { FieldHostTuning } from '../../../src/layers/milkyWay/field/host/@types/FieldHostTuning';

const PLAN: FieldFramePlan = {
  encodes: ['dustMap', 'field'],
  composites: ['field'],
  youngDiscFade: 1,
};

/** Lets the slot's `create().then(...)` run. */
const landed = () => new Promise<void>((resolve) => setTimeout(resolve));

function makeRuntime(cloudPending = false) {
  const host = {
    setTuning: vi.fn(),
    ensureFresh: vi.fn(),
    destroy: vi.fn(),
    plan: vi.fn(() => PLAN),
  } as unknown as GalaxyFieldHost;
  const fieldHost = createFieldHostSlot({
    create: async () => host,
    tuningFor: () => ({}) as FieldHostTuning,
  });
  return {
    runtime: {
      cloud: { inFlight: cloudPending },
      fieldHost,
    } as unknown as MilkyWayRuntime,
    host,
  };
}

function stateStub(enabled: boolean, starCount: number, renderer: MilkyWayRenderer = 'v1') {
  return {
    settings: { milkyWay: { enabled, renderer, cloud: { starCount }, field: { dust: true } } },
  } as unknown as PassState;
}

const snapshotStub = {} as ReadyFrameContext;
// The world origin is the Sun.
const viewsStub = [{ drawCamPos: [0, 0, 0] } as unknown as FrameView];

vi.mock('../../../src/layers/milkyWay/cloud/utils/reconcileMilkyWayCloud', () => ({
  reconcileMilkyWayCloud: vi.fn(),
}));
const reconcile = vi.mocked(reconcileMilkyWayCloud);
// The count is the third argument; the renderer and record are the runtime's own.
const countsAsked = () => reconcile.mock.calls.map((c) => c[2]);

describe('milkyWay frame planner', () => {
  it('generates the v1 cloud only while v1 is the renderer', () => {
    reconcile.mockClear();
    const { runtime } = makeRuntime();
    const planner = milkyWayPlanner(runtime);
    planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2'));
    expect(reconcile).not.toHaveBeenCalled();
    planner.plan(snapshotStub, viewsStub, stateStub(true, 7, 'v1'));
    expect(countsAsked()).toEqual([7]);
  });

  it('votes loading while the cloud waits on its generation pipelines', () => {
    const { runtime } = makeRuntime(true);
    const result = milkyWayPlanner(runtime).plan(snapshotStub, viewsStub, stateStub(true, 1, 'v1'));
    expect(result.loading).toBe(true);
  });

  it('reconciles even while the Milky Way is disabled', () => {
    reconcile.mockClear();
    const { runtime } = makeRuntime();
    const state = stateStub(false, 100000);
    milkyWayPlanner(runtime).plan(snapshotStub, viewsStub, state);
    expect(countsAsked()).toEqual([100000]);
  });

  it('the planner value carries the host and its plan only while the field part is on', async () => {
    const { runtime, host } = makeRuntime();
    const planner = milkyWayPlanner(runtime);
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v1')).value).toBeNull();
    // The host builds asynchronously: the first field frame has none yet.
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2')).value).toBeNull();
    await landed();
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2')).value).toEqual({
      host,
      plan: PLAN,
    });
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v1')).value).toBeNull();
    expect(host.destroy).toHaveBeenCalledTimes(1);
  });

  it('plans with the eye in the galaxy frame: the Sun sits in the disc plane', async () => {
    const { runtime, host } = makeRuntime();
    const planner = milkyWayPlanner(runtime);
    planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2'));
    await landed();
    planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2'));
    const [eye] = vi.mocked(host.plan).mock.calls[0]!;
    // 8.178 kpc of the disc's 17.5, in model units of a 10.5 outer radius.
    expect(Math.hypot(eye[0], eye[2])).toBeCloseTo(4.907, 2);
    expect(Math.abs(eye[1])).toBeLessThan(0.05);
  });
});
