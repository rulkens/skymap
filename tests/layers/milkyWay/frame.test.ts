/**
 * milkyWayPlanner — reconciles the cloud against the live `starCount` every
 * plan, not gated on `settings.milkyWay.enabled`, so re-enabling after a
 * tier change never draws a stale cloud; and carries the field's one plan,
 * with the direction cache's input and its votes.
 */
import { describe, it, expect, vi } from 'vitest';
import { milkyWayPlanner } from '../../../src/layers/milkyWay/frame';
import type { MilkyWayRuntime } from '../../../src/layers/milkyWay/@types/MilkyWayRuntime';
import type { MilkyWayRenderer } from '../../../src/layers/milkyWay/@types/MilkyWayRenderer';
import type { FieldCacheWake } from '../../../src/layers/milkyWay/field/cache/@types/FieldCacheWake';
import type { GalaxyFieldHost } from '../../../src/layers/milkyWay/field/host/@types/GalaxyFieldHost';
import type { GalaxyFieldRenderTargets } from '../../../src/layers/milkyWay/field/@types/GalaxyFieldRenderTargets';
import type { FieldFramePlan } from '../../../src/layers/milkyWay/field/@types/FieldFramePlan';
import type { PassState } from '../../../src/@types/engine/frame/PassState';
import type { ReadyFrameContext } from '../../../src/@types/engine/frame/ReadyFrameContext';
import type { FrameView } from '../../../src/@types/engine/frame/FrameView';
import { createFieldHostSlot } from '../../../src/layers/milkyWay/field/host/subsystems/createFieldHostSlot';
import type { FieldHostTuning } from '../../../src/layers/milkyWay/field/host/@types/FieldHostTuning';
import { createOrbitCamera } from '../../../src/utils/camera/orbitCamera/createOrbitCamera';
import { symmetricFrustum } from '../../../src/utils/camera/frustum/symmetricFrustum';

const TARGETS = {} as GalaxyFieldRenderTargets;
// The disc's alpha in each view, which the planner reads through the compute's own gate.
const alpha = vi.hoisted(() => ({ value: 1 as number | null }));
vi.mock('../../../src/layers/milkyWay/cloud/present/deriveMilkyWayCloudAlpha', () => ({
  deriveMilkyWayCloudAlpha: () => alpha.value,
}));
vi.mock('../../../src/layers/milkyWay/field/utils/fieldRenderTargetsOf', () => ({
  fieldRenderTargetsOf: () => TARGETS,
}));

const PLAN: FieldFramePlan = {
  encodes: ['dustMap', 'field'],
  composites: ['field'],
  fromCache: [],
};

function makeRuntime(reconcile = vi.fn(), cacheWake: FieldCacheWake = 'none') {
  const host = {
    setTuning: vi.fn(),
    ensureFresh: vi.fn(),
    destroy: vi.fn(),
    plan: vi.fn(() => ({ plan: PLAN, cacheWake })),
  } as unknown as GalaxyFieldHost;
  const fieldHost = createFieldHostSlot({
    create: () => host,
    tuningFor: () => ({}) as FieldHostTuning,
  });
  return { runtime: { cloud: { reconcile }, fieldHost } as unknown as MilkyWayRuntime, host };
}

function stateStub(
  enabled: boolean,
  starCount: number,
  renderer: MilkyWayRenderer = 'v1',
  cache = false,
) {
  return {
    settings: {
      milkyWay: {
        enabled,
        renderer,
        cloud: { starCount },
        field: { dust: true, cache, exposure: 2 },
      },
    },
  } as unknown as PassState;
}

const snapshotStub = {} as ReadyFrameContext;
// The world origin is the Sun.
const cam = createOrbitCamera({
  target: [0, 0, 1],
  distance: 1,
  yaw: 0,
  pitch: 0,
  fovYRad: 1,
  aspect: 1,
  near: 1e-4,
  far: 10,
});
const viewsStub = [
  { cam, frustum: symmetricFrustum(1, 1), drawCamPos: [0, 0, 0] } as unknown as FrameView,
];

describe('milkyWay frame planner', () => {
  it('reconciles even while the Milky Way is disabled', () => {
    const reconcile = vi.fn();
    const { runtime } = makeRuntime(reconcile);
    const state = stateStub(false, 100000);
    milkyWayPlanner(runtime).plan(snapshotStub, viewsStub, state, 1);
    expect(reconcile).toHaveBeenCalledTimes(1);
    expect(reconcile).toHaveBeenCalledWith(100000);
  });

  it('the planner value carries the host and its plan only while the field part is on', () => {
    const { runtime, host } = makeRuntime();
    const planner = milkyWayPlanner(runtime);
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v1'), 1).value).toBeNull();
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2'), 1).value).toEqual({
      host,
      plan: PLAN,
    });
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'both'), 1).value?.host).toBe(
      host,
    );
    expect(planner.plan(snapshotStub, viewsStub, stateStub(true, 1, 'v1'), 1).value).toBeNull();
    expect(host.destroy).toHaveBeenCalledTimes(1);
  });

  it('plans with the eye in the galaxy frame: the Sun sits in the disc plane', () => {
    const { runtime, host } = makeRuntime();
    milkyWayPlanner(runtime).plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2'), 1);
    const { eye } = vi.mocked(host.plan).mock.calls[0]![0].views[0]!;
    // 8.178 kpc of the disc's 17.5, in model units of a 10.5 outer radius.
    expect(Math.hypot(eye[0], eye[2])).toBeCloseTo(4.907, 2);
    expect(Math.abs(eye[1])).toBeLessThan(0.05);
  });

  // Cubes for a disc no view draws would be built at every stop, for nothing.
  it('hands the host the cache input only while the setting is on and a view draws the disc', () => {
    const inputFor = (cache: boolean, drawn: number | null) => {
      const { runtime, host } = makeRuntime();
      alpha.value = drawn;
      milkyWayPlanner(runtime).plan(snapshotStub, viewsStub, stateStub(true, 1, 'v2', cache), 1);
      alpha.value = 1;
      return vi.mocked(host.plan).mock.calls[0]![0];
    };
    expect(inputFor(false, 1).direct).toBe(true);
    expect(inputFor(true, null).direct).toBe(true);
    const cached = inputFor(true, 0.5);
    // The exposure the compute encodes with: a smaller one cuts the faces too early.
    expect(cached).toMatchObject({ direct: false, targets: TARGETS, exposure: 1 });
    expect(cached.views).toHaveLength(1);
  });

  // The app renders on demand: without the vote a build stops at the frame the camera does.
  it.each([
    ['none', false, false],
    ['restarted', true, false],
    ['converging', true, true],
  ] as const)('cache wake %s votes awake %s, loading %s', (cacheWake, awake, loading) => {
    const { runtime } = makeRuntime(vi.fn(), cacheWake);
    const result = milkyWayPlanner(runtime).plan(
      snapshotStub,
      viewsStub,
      stateStub(true, 1, 'v2', true),
      1,
    );
    expect(result).toMatchObject({ awake, loading, settling: false });
  });
});
