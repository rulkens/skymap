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
import type { FieldFramePlan } from '../../../src/layers/milkyWay/field/@types/FieldFramePlan';
import type { PassState } from '../../../src/@types/engine/frame/PassState';
import type { ReadyFrameContext } from '../../../src/@types/engine/frame/ReadyFrameContext';
import type { FrameView } from '../../../src/@types/engine/frame/FrameView';
import { fieldDrawable } from '../../../src/layers/milkyWay/field/stages/utils/fieldDrawable';
import { planField } from '../../../src/layers/milkyWay/field/utils/planField';
import { syncField } from '../../../src/layers/milkyWay/field/stages/utils/syncField';
import type { FieldHostTuning } from '../../../src/layers/milkyWay/field/host/@types/FieldHostTuning';

const PLAN: FieldFramePlan = {
  encodes: ['dustMap', 'field'],
  composites: ['field'],
  youngDiscFade: 1,
};

const TUNING = {} as FieldHostTuning;
const INPUT = { seed: 1 };

vi.mock('../../../src/layers/milkyWay/field/stages/utils/syncField', () => ({
  syncField: vi.fn(() => ({ pending: false, rebuilt: {} })),
}));
vi.mock('../../../src/layers/milkyWay/field/stages/utils/fieldDrawable', () => ({
  fieldDrawable: vi.fn(() => true),
}));
vi.mock('../../../src/layers/milkyWay/field/utils/planField', () => ({
  planField: vi.fn(() => PLAN),
}));

function makeRuntime(cloudPending = false) {
  return {
    cloud: { inFlight: cloudPending },
    field: {},
    fieldState: { active: false, input: { tuning: TUNING, value: INPUT } },
    fieldTuningFor: () => TUNING,
    requestRender: () => {},
  } as unknown as MilkyWayRuntime;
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
    const runtime = makeRuntime();
    const planner = milkyWayPlanner(runtime);
    planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2'), 1);
    expect(reconcile).not.toHaveBeenCalled();
    planner.plan(snapshotStub, viewsStub, stateStub(true, 7, 'v1'), 1);
    expect(countsAsked()).toEqual([7]);
  });

  it('votes loading while the cloud waits on its generation pipelines', () => {
    const runtime = makeRuntime(true);
    const result = milkyWayPlanner(runtime).plan(
      snapshotStub,
      viewsStub,
      stateStub(true, 1, 'v1'),
      1,
    );
    expect(result.loading).toBe(true);
  });

  it('reconciles even while the Milky Way is disabled', () => {
    reconcile.mockClear();
    const runtime = makeRuntime();
    const state = stateStub(false, 100000);
    milkyWayPlanner(runtime).plan(snapshotStub, viewsStub, state, 1);
    expect(countsAsked()).toEqual([100000]);
  });

  it('the planner value carries the tuning, input and plan only while the field part is on and drawable', () => {
    const planner = milkyWayPlanner(makeRuntime());
    vi.mocked(syncField).mockClear();
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v1'), 1).value).toBeNull();
    expect(vi.mocked(syncField).mock.calls[0]![2]).toBeNull();
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2'), 1).value).toEqual({
      tuning: TUNING,
      input: INPUT,
      plan: PLAN,
    });
    vi.mocked(fieldDrawable).mockReturnValueOnce(false);
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2'), 1).value).toBeNull();
  });

  it('votes loading while the field compiles or bakes', () => {
    vi.mocked(syncField).mockReturnValueOnce({ pending: true, rebuilt: {} });
    const result = milkyWayPlanner(makeRuntime()).plan(
      snapshotStub,
      viewsStub,
      stateStub(true, 1, 'v2'),
      1,
    );
    expect(result.loading).toBe(true);
  });

  it('builds the field only once the disk is visible, and keeps it after it fades out', () => {
    const runtime = makeRuntime();
    const planner = milkyWayPlanner(runtime);
    const state = stateStub(true, 1, 'v2');
    vi.mocked(syncField).mockClear();
    const hidden = planner.plan(snapshotStub, viewsStub, state, 0);
    expect(vi.mocked(syncField).mock.calls[0]![2]).toBeNull();
    expect(hidden.value).toBeNull();
    expect(hidden.loading).toBe(false);
    planner.plan(snapshotStub, viewsStub, state, 0.4);
    expect(vi.mocked(syncField).mock.calls[1]![2]).toBe(TUNING);
    // The sync's on edge marks it built; a fade back to 0 must not release it.
    runtime.fieldState.active = true;
    expect(planner.plan(snapshotStub, viewsStub, state, 0).value).not.toBeNull();
    expect(vi.mocked(syncField).mock.calls[2]![2]).toBe(TUNING);
  });

  it('plans with the eye in the galaxy frame: the Sun sits in the disc plane', () => {
    vi.mocked(planField).mockClear();
    milkyWayPlanner(makeRuntime()).plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2'), 1);
    const eye = vi.mocked(planField).mock.calls[0]![3];
    // 8.178 kpc of the disc's 17.5, in model units of a 10.5 outer radius.
    expect(Math.hypot(eye[0], eye[2])).toBeCloseTo(4.907, 2);
    expect(Math.abs(eye[1])).toBeLessThan(0.05);
  });
});
