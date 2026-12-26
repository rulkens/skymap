import { beforeAll, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';

import type { DriverCtx } from '../../../../src/@types/engine/camera/DriverCtx';
import type { TimelineCameraMemory } from '../../../../src/@types/camera/timeline/TimelineCameraMemory';
import type { TimelineOffsets } from '../../../../src/@types/camera/timeline/TimelineOffsets';
import type { CameraPose } from '../../../../src/@types/camera/pose/CameraPose';
import type { FollowMemory } from '../../../../src/@types/engine/camera/FollowMemory';
import type { DriverId } from '../../../../src/@types/engine/camera/DriverId';
import type { TimelineEvent } from '../../../../src/@types/exhibits/timeline/TimelineEvent';
import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';
import { TIMELINE_EASE_MS } from '../../../../src/data/camera/timeline/timelineEaseMs';
import { TIMELINE_FLYBY_LEAD_DAYS } from '../../../../src/data/exhibits/timeline/timelineFlybyLeadDays';
import { buildTimelineProfile } from '../../../../src/utils/camera/timeline/buildTimelineProfile';
import { interpolateClockProfile } from '../../../../src/utils/time/interpolateClockProfile';
import { MISSION_EVENTS } from '../../../../src/layers/missions/events/data/missionEvents.generated';
import { ORIENTATION_FRAMES } from '../../../../src/data/orientation/orientationFrames';
import { timelinePose } from '../../../../src/utils/camera/timeline/timelinePose';
import { deriveBodyStates } from '../../../../src/services/engine/frame/deriveBodyStates';
import { aimCamera } from '../../../../src/state/camera/cameraIntentSlice';
import { inputGestureEnded, inputGestureStarted } from '../../../../src/state/input/inputSlice';
import { setTimelineLane } from '../../../../src/state/settings/core/timelineSlice';
import { absoluteArm } from '../../../../src/utils/camera/arms/absoluteArm';
import { rootReducer } from '../../../../src/store/rootReducer';
import { eyeMpcOf } from '../../../../src/utils/camera/orbitPose/eyeMpcOf';
import { bodyRelativeState } from '../../../../src/utils/camera/timeline/bodyRelativeState';
import { orbitAnglesLookingAlong } from '../../../../src/utils/camera/orbitPose/orbitAnglesLookingAlong';
import { timelineStops } from '../../../../src/utils/camera/timeline/timelineStops';
import { voyagerTimeline } from '../../../helpers/missions/voyagerTimeline';
import { timelineEventMs } from '../../../../src/utils/exhibits/timeline/timelineEventMs';
import { bodyRadiusMpc } from '../../../../src/utils/camera/surfaceFrame/bodyRadiusMpc';
import { dot3 } from '../../../../src/utils/math/dot3';
import { normalize3 } from '../../../../packages/shared/src/utils/math/normalize3';
import { unixMsToJulianDays } from '../../../../src/utils/time/unixMsToJulianDays';
import { makeDriverCtx } from '../../../helpers/camera/makeDriverCtx';
import { loadVoyagerStopWindows } from '../../../helpers/missions/loadVoyagerStopWindows';
import { asSceneBodyId } from '../../../../src/utils/scene/asSceneBodyId';

const neptune = MISSION_EVENTS.find((e) => e.id === 'voyager2-neptune') as TimelineEvent;
const tc = unixMsToJulianDays(timelineEventMs(neptune));
const FOV = 0.9;
const ASPECT = 16 / 9;
const BASIS = ORIENTATION_FRAMES.equatorial;
const FRAME_MS = 16;

beforeAll(loadVoyagerStopWindows);

const TIMELINE = voyagerTimeline();

/** What the hold and the visitor leave behind: the craft, the aim's ease and the offsets. */
type Mission = {
  readonly craftId: string;
  readonly offsets: TimelineOffsets;
  readonly reaim: boolean;
};

function missionOf(
  offsets: TimelineOffsets = { yaw: 0, pitch: 0, zoom: 1 },
  reaim = false,
  craftId = 'voyager2',
): Mission {
  return { craftId, offsets, reaim };
}

const stopsOf = (craftId: string) =>
  timelineStops(MISSION_EVENTS.filter((e) => e.bodyId === craftId));

/** A store with the craft selected and the aim token set, as the hold leaves it. */
function storeOf(mission: Mission) {
  const store = configureStore({ reducer: rootReducer });
  store.dispatch(setTimelineLane(mission.craftId));
  store.dispatch(aimCamera({ ease: mission.reaim }));
  return store;
}

/** The row's slot holding the mission's offsets on the store's aim token, no view yet. */
function ownOf(store: ReturnType<typeof storeOf>, mission: Mission): TimelineCameraMemory {
  const aim = store.getState().camera.intent.aim;
  return { aim, offsets: mission.offsets, craft: null, view: null };
}

/** A ctx carrying the row's first-frame slot along, so a spread copy keeps it. */
type MissionCtx = DriverCtx & { readonly own: TimelineCameraMemory };

function ctxAt(
  mission: Mission,
  simDays: number,
  winnerLastFrame: DriverId = 'resting',
): MissionCtx {
  const store = storeOf(mission);
  const ctx = makeDriverCtx({
    state: store.getState(),
    simDays,
    poseBasis: BASIS,
    projection: { fovYRad: FOV, aspect: ASPECT, near: 0, far: 1 },
    winnerLastFrame,
  });
  return { ...ctx, own: ownOf(store, mission) };
}

const poseAt = (ctx: MissionCtx, mem: FollowMemory | null = null) =>
  timelinePose(ctx, mem, ctx.own, TIMELINE);

function inFrustum(eye: Vec3, aim: Vec3, p: Vec3): boolean {
  const fwd = normalize3([aim[0] - eye[0], aim[1] - eye[1], aim[2] - eye[2]]);
  const d = normalize3([p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]);
  return Math.acos(dot3(fwd, d)) < Math.atan(Math.tan(FOV / 2) * Math.min(1, ASPECT));
}

function worldPose(ctx: ReturnType<typeof ctxAt>) {
  const { pose } = poseAt(ctx);
  if (pose.frame !== 'absolute') throw new Error('expected the world arm');
  return pose.pose;
}

describe('timelinePose', () => {
  it('looks from outside the bend at the cruise height above the ecliptic, zero offsets', () => {
    const pose = worldPose(ctxAt(missionOf(), tc));
    const eye = eyeMpcOf(pose, BASIS);
    const ecliptic = ORIENTATION_FRAMES.ecliptic;
    const view = orbitAnglesLookingAlong(
      [pose.target[0] - eye[0], pose.target[1] - eye[1], pose.target[2] - eye[2]],
      ecliptic,
    );
    expect(view.pitch).toBeCloseTo(TIMELINE.cruise.pitch, 9);
    // Eye beyond the craft on the planet's far side from it at closest approach.
    const { rKm } = bodyRelativeState('voyager2', 'neptune', tc)!;
    const outside = orbitAnglesLookingAlong([-rKm[0], -rKm[1], -rKm[2]], ecliptic);
    expect(view.yaw).toBeCloseTo(outside.yaw, 9);
  });

  it.each([-2, 0, 2])('keeps Voyager 2 and Neptune in frame at closest %+d d', (dDays) => {
    const pose = worldPose(ctxAt(missionOf(), tc + dDays));
    const eye = eyeMpcOf(pose, BASIS);
    const states = deriveBodyStates(tc + dDays);
    const craft = states.get(asSceneBodyId('voyager2'))!.positionMpc;
    const target = states.get(asSceneBodyId('neptune'))!.positionMpc;
    expect(inFrustum(eye, pose.target, craft)).toBe(true);
    expect(inFrustum(eye, pose.target, target)).toBe(true);
  });

  it('writes the offsets a live drag holds the view at', () => {
    const want = { yaw: 0.4, pitch: -0.25, zoom: 1.8 };
    // The pose the same mission shows once those offsets are in the store.
    const shown = worldPose(ctxAt(missionOf(want), tc));
    const ctx = ctxAt(missionOf(), tc, 'timeline');
    const dragging = { ...ctx.state, input: { ...ctx.state.input, owner: 'canvas' as const } };
    const payload = poseAt({ ...ctx, state: dragging, authoredWorld: shown }).own!.offsets;
    expect(payload.yaw).toBeCloseTo(want.yaw, 9);
    expect(payload.pitch).toBeCloseTo(want.pitch, 9);
    expect(payload.zoom).toBeCloseTo(want.zoom, 9);
  });

  it('turns a swallowed wheel notch into a zoom offset', () => {
    const ctx = ctxAt(missionOf(), tc, 'timeline');
    const dist = poseAt(ctx).memory!.distanceTarget!;
    const payload = poseAt({ ...ctx, followDistanceTarget: dist * 0.5 }).own!.offsets;
    expect(payload.zoom).toBeCloseTo(0.5, 9);
  });

  it('keeps the offsets it was handed when nothing touched them', () => {
    const ctx = ctxAt(missionOf(), tc, 'timeline');
    expect(poseAt(ctx).own!.offsets).toBe(ctx.own.offsets);
  });

  it('drops the offsets on an entry, keeps them on an easing re-aim', () => {
    const want = { yaw: 0.4, pitch: -0.25, zoom: 1.8 };
    const stale = (reaim: boolean) => {
      const ctx = ctxAt(missionOf(want, reaim), tc, 'timeline');
      // The slot is from an older token: a new entry or re-aim since.
      return poseAt({ ...ctx, own: { ...ctx.own, aim: { ease: false } } }).own!.offsets;
    };
    expect(stale(false)).toEqual({ yaw: 0, pitch: 0, zoom: 1 });
    expect(stale(true)).toEqual(want);
  });

  describe('zooming in at a launch', () => {
    const launch = MISSION_EVENTS.find((e) => e.id === 'voyager1-launch') as TimelineEvent;
    const t = unixMsToJulianDays(timelineEventMs(launch)) + 1 / 24;
    const zoomed = missionOf({ yaw: 0, pitch: 0, zoom: 0.01 }, false, 'voyager1');
    const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

    it('keeps the eye outside the planet and slides the aim to the craft', () => {
      const states = deriveBodyStates(t);
      const earth = states.get(asSceneBodyId('earth'))!.positionMpc;
      const craft = states.get(asSceneBodyId('voyager1'))!.positionMpc;
      const pose = worldPose(ctxAt(zoomed, t));
      const exact = worldPose(ctxAt(missionOf(undefined, false, 'voyager1'), t));
      expect(dist(eyeMpcOf(pose, BASIS), earth)).toBeGreaterThanOrEqual(bodyRadiusMpc('earth'));
      expect(dist(pose.target, craft)).toBeLessThan(dist(exact.target, craft));
    });

    it('stops in front of the planet and writes that zoom back, so notches do not pile up', () => {
      // Zoom 0.01 puts the eye inside Earth, on the far side of it from the craft.
      const ctx = ctxAt(missionOf(undefined, false, 'voyager1'), t, 'timeline');
      const dist1 = poseAt(ctx).memory!.distanceTarget!;
      const out = poseAt({ ...ctx, followDistanceTarget: dist1 * 0.01 });
      const zoom = out.own!.offsets.zoom;
      expect(zoom).toBeLessThan(0.01);
      if (out.pose.frame !== 'absolute') throw new Error('expected the world arm');
      const earth = deriveBodyStates(t).get(asSceneBodyId('earth'))!.positionMpc;
      const eye = eyeMpcOf(out.pose.pose, BASIS);
      expect(dist(eye, earth) / bodyRadiusMpc('earth')).toBeCloseTo(1.02, 6);
      const again = worldPose(ctxAt(missionOf({ yaw: 0, pitch: 0, zoom }, false, 'voyager1'), t));
      expect(again.distance / out.pose.pose.distance).toBeCloseTo(1, 9);
    });
  });

  describe('ease after a re-aim', () => {
    const from = {
      target: [1e-9, 2e-9, 3e-9] as Vec3,
      yaw: 1.2,
      pitch: 0.3,
      distance: 5e-7,
    };
    // The step's first frame (elapsed 0) captures `from`; later frames carry that memory.
    const eased = (elapsedMs: number) => {
      const base = ctxAt(missionOf(undefined, true), tc);
      const first = poseAt({ ...base, elapsedMs: 0, authoredWorld: from });
      const ctx = { ...base, elapsedMs, authoredWorld: from };
      const { pose } = timelinePose(ctx, first.memory, first.own!, TIMELINE);
      if (pose.frame !== 'absolute') throw new Error('expected the world arm');
      return pose.pose;
    };
    const exact = () => worldPose(ctxAt(missionOf(), tc));

    it('starts on the pose the camera was showing, though the craft is out of it', () => {
      const pose = eased(0);
      pose.target.forEach((v, i) => expect(v).toBeCloseTo(from.target[i]!, 18));
      expect(pose.distance).toBeCloseTo(from.distance, 12);
      expect(pose.yaw).toBeCloseTo(from.yaw, 9);
    });

    it('is the exact per-frame frame once the ease has run', () => {
      expect(eased(TIMELINE_EASE_MS)).toEqual(exact());
      expect(eased(TIMELINE_EASE_MS * 5)).toEqual(exact());
    });

    it('is in between part-way', () => {
      const mid = eased(TIMELINE_EASE_MS / 2);
      expect(mid.target).not.toEqual(from.target);
      expect(mid.target).not.toEqual(exact().target);
    });

    it('never eases a mission that has not re-aimed', () => {
      const ctx = { ...ctxAt(missionOf(), tc), elapsedMs: 0, authoredWorld: from };
      expect(worldPose(ctx)).toEqual(exact());
    });
  });

  /** Drives the driver frame by frame as the loop does: memory and the shown pose carried. */
  function drive(
    mission: Mission,
    frames: number,
    daysAt: (wallMs: number) => number,
    start: CameraPose,
    each: (pose: CameraPose, simDays: number, wallMs: number) => void,
    stepFromDays?: number,
  ) {
    const store = storeOf(mission);
    let mem: FollowMemory | null = null;
    let own = ownOf(store, mission);
    let shown = start;
    const frame = (simDays: number, wallMs: number) => {
      const ctx = makeDriverCtx({
        state: store.getState(),
        simDays,
        elapsedMs: wallMs,
        poseBasis: BASIS,
        projection: { fovYRad: FOV, aspect: ASPECT, near: 0, far: 1 },
        winnerLastFrame: 'timeline',
        authoredWorld: shown,
      });
      const out = timelinePose(ctx, mem, own, TIMELINE);
      if (out.pose.frame !== 'absolute') throw new Error('expected the world arm');
      mem = out.memory;
      own = out.own!;
      shown = out.pose.pose;
    };
    // A step: one frame shown on the old aim, then a re-aim and the clock's jump.
    if (stepFromDays !== undefined) {
      frame(stepFromDays, 0);
      store.dispatch(aimCamera({ ease: true }));
    }
    for (let f = 0; f < frames; f++) {
      const wallMs = f * FRAME_MS;
      const simDays = daysAt(wallMs);
      frame(simDays, wallMs);
      each(shown, simDays, wallMs);
    }
  }

  function craftInView(pose: CameraPose, simDays: number): boolean {
    const craft = deriveBodyStates(simDays).get(asSceneBodyId('voyager2'))!.positionMpc;
    return inFrustum(eyeMpcOf(pose, BASIS), pose.target, craft);
  }

  it('keeps the craft in view through a step’s ease on a paused clock', () => {
    const start = worldPose(ctxAt(missionOf(), tc - 30));
    let out = 0;
    drive(
      missionOf(undefined, true),
      TIMELINE_EASE_MS / FRAME_MS + 2,
      () => tc - 2,
      start,
      (p, t) => {
        if (!craftInView(p, t)) out++;
      },
    );
    // Only the first frame may miss: the clock jumped and the shown pose is the old one.
    expect(out).toBeLessThanOrEqual(1);
  });

  /** The craft's distance from the pose target, in pose distances: its place on screen. */
  function craftOffset(pose: CameraPose, simDays: number): number {
    const craft = deriveBodyStates(simDays).get(asSceneBodyId('voyager2'))!.positionMpc;
    const t = pose.target;
    return Math.hypot(craft[0] - t[0], craft[1] - t[1], craft[2] - t[2]) / pose.distance;
  }

  // Clocks fast enough that the craft travels far past its view during one ease, as a captured asteroid
  // does at 1× on Earth's orbit: the ease must ride along with it, not pull back to where it started.
  it.each([
    ['the post-flyby hand-off', tc + TIMELINE_FLYBY_LEAD_DAYS - 0.02, undefined, 1 / 100],
    ['a step', tc - 1.5, tc - 30, 1 / 1000],
  ] as const)('carries %s’s ease along with the craft', (_, t0, stepFrom, daysPerMs) => {
    const frames = (TIMELINE_EASE_MS * 1.1) / FRAME_MS;
    const daysAt = (w: number) => t0 + w * daysPerMs;
    let worst = 0;
    drive(
      missionOf(),
      frames,
      daysAt,
      worldPose(ctxAt(missionOf(), t0)),
      (p, t) => {
        worst = Math.max(worst, craftOffset(p, t));
      },
      stepFrom,
    );
    const end = daysAt(frames * FRAME_MS);
    expect(worst).toBeLessThan(craftOffset(worldPose(ctxAt(missionOf(), end)), end) * 1.001);
  });

  it('keeps the craft in view, smoothly, through the post-flyby hand-off at 4×', () => {
    const from = tc + TIMELINE_FLYBY_LEAD_DAYS - 0.02;
    const profile = buildTimelineProfile(stopsOf('voyager2'), 'voyager2', from, tc + 4000, 4, 0);
    const stopsSeen = new Set<unknown>();
    let out = 0;
    let jump = 0;
    let prev: CameraPose | null = null;
    drive(
      missionOf(),
      (TIMELINE_EASE_MS * 1.5) / FRAME_MS,
      (w) => interpolateClockProfile(profile, w),
      worldPose(ctxAt(missionOf(), from)),
      (p, t) => {
        stopsSeen.add(t > tc + TIMELINE_FLYBY_LEAD_DAYS);
        if (!craftInView(p, t)) out++;
        if (prev) {
          const e0 = eyeMpcOf(prev, BASIS);
          const e1 = eyeMpcOf(p, BASIS);
          jump = Math.max(
            jump,
            Math.abs(Math.log(p.distance / prev.distance)),
            Math.hypot(e1[0] - e0[0], e1[1] - e0[1], e1[2] - e0[2]) / p.distance,
          );
        }
        prev = p;
      },
    );
    expect(stopsSeen.size).toBe(2); // the run crossed the trigger
    expect(out).toBe(0);
    // Smooth: no frame zooms or moves the eye by more than a tenth of the view.
    expect(jump).toBeLessThan(0.1);
  });

  it('a drag turns the view about the moving craft at 1×, zoomed in, and releases in place', () => {
    const profile = buildTimelineProfile(stopsOf('voyager2'), 'voyager2', tc - 0.3, tc + 5, 1, 0);
    let w0 = 0;
    while (interpolateClockProfile(profile, w0) < tc) w0 += FRAME_MS;
    const zoomedIn = missionOf({ yaw: 0, pitch: 0, zoom: 0.05 });
    const store = storeOf(zoomedIn);
    let own = ownOf(store, zoomedIn);
    let mem: FollowMemory | null = null;
    let shown: CameraPose | null = null;
    let out = 0;
    const frame = (f: number) => {
      const simDays = interpolateClockProfile(profile, w0 + f * FRAME_MS);
      // The drag arm steps last frame's pose; here a steady yaw per frame.
      const register = shown && { ...shown, yaw: shown.yaw + 0.003 };
      const r = timelinePose(
        makeDriverCtx({
          state: store.getState(),
          simDays,
          elapsedMs: f * FRAME_MS,
          poseBasis: BASIS,
          projection: { fovYRad: FOV, aspect: ASPECT, near: 0, far: 1 },
          winnerLastFrame: 'timeline',
          ...(register && { register: absoluteArm(register), authoredWorld: register }),
        }),
        mem,
        own,
        TIMELINE,
      );
      own = r.own!;
      if (r.pose.frame !== 'absolute') throw new Error('expected the world arm');
      mem = r.memory;
      shown = r.pose.pose;
      if (!craftInView(shown, simDays)) out++;
      return shown;
    };
    frame(0);
    store.dispatch(inputGestureStarted({ source: 'canvas', intent: 'orbit' }));
    let f = 1;
    for (; f < 125; f++) frame(f);
    expect(out).toBe(0);
    expect(Math.abs(own.offsets.yaw)).toBeGreaterThan(0.2);
    const held = shown!;
    store.dispatch(inputGestureEnded({ source: 'canvas' }));
    const released = frame(f);
    // The aim moves on with the craft as on any frame; the view and its distance hold.
    expect(Math.abs(released.yaw - held.yaw)).toBeLessThan(0.005);
    expect(Math.abs(released.pitch - held.pitch)).toBeLessThan(0.005);
    expect(Math.abs(Math.log(released.distance / held.distance))).toBeLessThan(0.005);
    expect(out).toBe(0);
  });

  describe('visitor offsets', () => {
    const want = { yaw: 0.4, pitch: -0.25, zoom: 1.8 };
    const run = (mission: Mission, steps: { ms: number; days?: number }[]) => {
      const store = storeOf(mission);
      let own = ownOf(store, mission);
      let mem: FollowMemory | null = null;
      let shown: CameraPose | undefined;
      const poses: CameraPose[] = [];
      for (const { ms, days = tc } of steps) {
        const ctx = makeDriverCtx({
          state: store.getState(),
          simDays: days,
          elapsedMs: ms,
          poseBasis: BASIS,
          projection: { fovYRad: FOV, aspect: ASPECT, near: 0, far: 1 },
          winnerLastFrame: 'timeline',
          ...(shown && { authoredWorld: shown }),
        });
        const out = timelinePose(ctx, mem, own, TIMELINE);
        if (out.pose.frame !== 'absolute') throw new Error('expected the world arm');
        mem = out.memory;
        own = out.own!;
        shown = out.pose.pose;
        poses.push(shown);
      }
      return { poses, offsets: own.offsets };
    };

    it('hold through any idle within one view', () => {
      const r = run(missionOf(want), [{ ms: 0 }, { ms: 10_000 }]);
      expect(r.poses[1]).toEqual(worldPose(ctxAt(missionOf(want), tc)));
      expect(r.offsets).toEqual(want);
    });

    it('reset with the ease into the next camera view', () => {
      const before = tc + TIMELINE_FLYBY_LEAD_DAYS - 0.02;
      const after = tc + TIMELINE_FLYBY_LEAD_DAYS + 0.02;
      const r = run(missionOf(want), [
        { ms: 0, days: before },
        { ms: FRAME_MS, days: after },
        { ms: FRAME_MS + TIMELINE_EASE_MS, days: after },
      ]);
      expect(r.offsets).toEqual({ yaw: 0, pitch: 0, zoom: 1 });
      // Eased, not snapped: the switch frame still shows the pose before it.
      expect(r.poses[1]!.distance / r.poses[0]!.distance).toBeCloseTo(1, 6);
      expect(r.poses[2]).toEqual(worldPose(ctxAt(missionOf(), after)));
    });
  });

  describe('approaching the framed planet with the clock running', () => {
    const DAYS = [-20, -16, -12, -8, -4].map((d) => tc + d);
    /** Frames over `DAYS`, no input after the first; the shown distance and zoom each frame. */
    const approach = (zoom: number) => {
      const mission = missionOf({ yaw: 0, pitch: 0, zoom });
      const store = storeOf(mission);
      let own = ownOf(store, mission);
      let shown: CameraPose | undefined;
      return DAYS.map((simDays, f) => {
        const ctx = makeDriverCtx({
          state: store.getState(),
          simDays,
          elapsedMs: f * FRAME_MS,
          poseBasis: BASIS,
          projection: { fovYRad: FOV, aspect: ASPECT, near: 0, far: 1 },
          winnerLastFrame: 'timeline',
          ...(shown && { authoredWorld: shown }),
        });
        const out = timelinePose(ctx, null, own, TIMELINE);
        if (out.pose.frame !== 'absolute') throw new Error('expected the world arm');
        own = out.own!;
        shown = out.pose.pose;
        return { distance: shown.distance, zoom: own.offsets.zoom };
      });
    };

    it('holds a zoomed-in distance while the frame shrinks', () => {
      const run = approach(0.1);
      run.forEach((r) => expect(r.distance / run[0]!.distance).toBeCloseTo(1, 9));
    });

    it('lets a zoomed-out view scale with the frame', () => {
      const run = approach(2);
      expect(run.at(-1)!.distance).toBeLessThan(run[0]!.distance * 0.9);
      run.forEach((r) => expect(r.zoom).toBe(2));
    });

    it('rides the auto framing once the frame shrinks below the held distance', () => {
      const run = approach(0.95);
      expect(run.at(-1)!.zoom).toBe(1);
      expect(run.at(-1)!.distance).toBeLessThan(run[0]!.distance);
    });
  });
});
