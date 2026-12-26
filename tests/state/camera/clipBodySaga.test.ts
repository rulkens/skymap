/**
 * clipBodySaga tests — integration over a real store, driven through
 * `watchTakeoverSaga` the way the app starts a registry clip.
 *
 * The `playClip` seam is stubbed, so these assert the body's routing contract
 * (resolve + run on start, cancel on `exitTakeover` or a superseding start,
 * clock freeze and restore), not the clip player. Cancellation is observed via
 * the seam Promise's `[CANCEL]` hook, the one the production seam routes into
 * `clipPlayer.stop()`.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import createSagaMiddleware from 'redux-saga';
import { configureStore } from '@reduxjs/toolkit';
import { CANCEL } from '@redux-saga/core';

import { rootReducer } from '../../../src/store/rootReducer';
import { watchTakeoverSaga } from '../../../src/state/takeover/watchTakeoverSaga';
import { exitTakeover } from '../../../src/state/takeover/takeoverActions';
import { startClip } from '../../../src/state/camera/clipActions';
import { clockTo } from '../../../src/state/tour/clockTo';
import { watchClockToSaga } from '../../../src/state/tour/watchClockToSaga';
import { selectTakeoverSource } from '../../../src/state/takeover/selectors';
import { hashBodyFor } from '../../../src/state/url/hashBodyFor';
import { setRate, setSimDays, goLive, pause, resume } from '../../../src/state/time/timeSlice';
import { deriveSimDays } from '../../../src/utils/time/deriveSimDays';
import { deriveBodyStates } from '../../../src/services/engine/frame/deriveBodyStates';
import { CONST_J2000 } from '../../../src/data/time/constJ2000';
import { APP_CLIP_REGISTRY } from '../../../src/compositions/appClips';
import {
  selectionResolverOver,
  type StructureRowFixture,
} from '../../support/selectionResolverOver';
import type { ClipData } from '../../../src/@types/animation/ClipData';
import type { LiveCameraRuntime } from '../../../src/store/types';
import type { StructureInfo } from '../../../src/@types/data/structure/StructureInfo';
import { asSceneBodyId } from '../../../src/utils/scene/asSceneBodyId';
import { installAppSelectionKinds } from '../../support/installAppSelectionKinds';

installAppSelectionKinds();

// CANCEL is typed as `string` in @redux-saga/core, but its runtime value is a
// Symbol. Cast so we can use it as a property key on the seam Promise stub.
const CANCEL_SYM = CANCEL as unknown as symbol;

const flush = () => new Promise((r) => setTimeout(r, 0));

// A real registered clip — the saga resolves the id to this clip's ClipData
// before handing it to the seam.
const CLIP_ID = 'flyout' as const;
const EXPECTED = APP_CLIP_REGISTRY[CLIP_ID].data;

type PlayClipStub = ReturnType<typeof vi.fn<(clip: ClipData) => Promise<void>>>;

/** A seam stub that never resolves but records cancellation via [CANCEL]. */
function blockingSeam(onCancel: () => void): PlayClipStub {
  return vi.fn<(clip: ClipData) => Promise<void>>().mockImplementation(() => {
    const p = new Promise<void>(() => {}) as Promise<void> & { [key: symbol]: () => void };
    p[CANCEL_SYM] = onCancel;
    return p;
  });
}

// The default store resolves nothing — fine for focus-free clips like flyout.
const EMPTY_STRUCTURES: StructureRowFixture = { byId: () => null, byCategory: () => [] };

const RUNTIME: LiveCameraRuntime = {
  from: { target: [0, 0, 0], yaw: 0, pitch: 0, distance: 1 },
  fovYRad: 0.8,
  aspect: 16 / 9,
  upBasisQuat: [0, 0, 0, 1],
  clipAt: null,
};

function buildHarness(seam: PlayClipStub, structures: StructureRowFixture = EMPTY_STRUCTURES) {
  const sagaMiddleware = createSagaMiddleware();
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefault) => getDefault().concat(sagaMiddleware),
  });
  sagaMiddleware.setContext({
    playClip: (clip: ClipData) => seam(clip),
    selection: selectionResolverOver(structures),
    cameraRuntime: () => RUNTIME,
  });
  sagaMiddleware.run(watchTakeoverSaga);
  sagaMiddleware.run(watchClockToSaga);
  return { store };
}

describe('clipBodySaga', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    // Tear down the `performance.now` spy the clock-freeze tests install.
    vi.restoreAllMocks();
  });

  it('resolves the id and runs the playClip seam with the clip data on a startClip action', async () => {
    const seam = vi.fn<(clip: ClipData) => Promise<void>>().mockResolvedValue(undefined);
    const { store } = buildHarness(seam);

    store.dispatch(startClip(CLIP_ID));
    await flush();

    expect(seam).toHaveBeenCalledTimes(1);
    expect(seam).toHaveBeenCalledWith(EXPECTED);
  });

  it('cancels the in-flight seam on exitTakeover', async () => {
    let cancelled = false;
    const seam = blockingSeam(() => {
      cancelled = true;
    });
    const { store } = buildHarness(seam);

    store.dispatch(startClip(CLIP_ID));
    await flush();
    expect(cancelled).toBe(false);

    store.dispatch(exitTakeover());
    await flush();

    // The race's exit arm wins → the run call is cancelled → [CANCEL] fires.
    expect(cancelled).toBe(true);
  });

  it('resolves a focus-bearing clip before handing it to the seam', async () => {
    // Regression: the standalone clip-play path must run resolveClipFoci, like
    // the tour does. A flyPath with atFocus waypoints would otherwise reach
    // compileClip unresolved and throw at the first frame.
    const groups: Record<string, StructureInfo> = {
      'galaxy-group-m81-group': {
        type: 'structure',
        category: 'galaxy-group',
        id: 'galaxy-group-m81-group',
        name: 'M81 Group',
        worldPos: [10, 0, 0],
        featured: true,
        physicalRadiusMpc: 2,
      } as StructureInfo,
      'galaxy-group-cen-a-group': {
        type: 'structure',
        category: 'galaxy-group',
        id: 'galaxy-group-cen-a-group',
        name: 'Cen A Group',
        worldPos: [0, 10, 0],
        featured: true,
        physicalRadiusMpc: 3,
      } as StructureInfo,
      'galaxy-group-sculptor-group': {
        type: 'structure',
        category: 'galaxy-group',
        id: 'galaxy-group-sculptor-group',
        name: 'Sculptor Group',
        worldPos: [0, 0, 10],
        featured: true,
        physicalRadiusMpc: 2,
      } as StructureInfo,
    };
    const structures: StructureRowFixture = {
      byId: (id) => groups[id] ?? null,
      byCategory: () => [],
    };

    const seam = vi.fn<(clip: ClipData) => Promise<void>>().mockResolvedValue(undefined);
    const { store } = buildHarness(seam, structures);

    store.dispatch(startClip('flyPathDemo'));
    await flush();

    expect(seam).toHaveBeenCalledTimes(1);
    const handed = seam.mock.calls[0]![0];
    const fp = handed.timeline[0]!;
    if (fp.kind !== 'flyPath') throw new Error('expected a flyPath effect');
    // Every waypoint is resolved to at-form — no id-bearing waypoints survive.
    for (const w of fp.waypoints) {
      expect('at' in w).toBe(true);
    }
  });

  it('a running clip keeps clip= in the hash and drops it when the clip ends', async () => {
    const { store } = buildHarness(blockingSeam(() => {}));

    store.dispatch(startClip(CLIP_ID));
    await flush();
    store.dispatch(startClip('flowOrbit'));
    await flush();
    expect(hashBodyFor(store.getState())).toContain('clip=flowOrbit');

    store.dispatch(exitTakeover());
    await flush();
    expect(hashBodyFor(store.getState())).not.toContain('clip=');
  });

  it('cancels the prior run when a second startClip arrives', async () => {
    let cancelCount = 0;
    const seam = blockingSeam(() => {
      cancelCount++;
    });
    const { store } = buildHarness(seam);

    store.dispatch(startClip(CLIP_ID));
    await flush();
    store.dispatch(startClip(CLIP_ID));
    await flush();

    // The watcher cancelled the first run (one [CANCEL]); both runs called the seam.
    expect(cancelCount).toBe(1);
    expect(seam).toHaveBeenCalledTimes(2);
  });

  it('pauses the sim clock on clip start, freezing the pre-clip instant', async () => {
    // A blocking seam keeps the clip "playing", so the clock stays frozen for
    // the assertion (no restore fires while the run arm is still pending).
    const seam = blockingSeam(() => {});
    const { store } = buildHarness(seam);

    // A manual clock advancing at the default '1 s/s' detent from a known anchor.
    const T0 = 1000;
    store.dispatch(setSimDays({ simDays: 2451545, nowMs: T0 }));

    // Freeze the wall clock so the saga's `pause` nowMs is deterministic.
    const T1 = 4000; // 3 real seconds later
    vi.spyOn(performance, 'now').mockReturnValue(T1);

    const preClip = store.getState().time;
    const frozenAt = deriveSimDays(preClip, T1);

    store.dispatch(startClip(CLIP_ID));
    await flush();

    const after = store.getState().time;
    expect(after.paused).toBe(true);
    // Re-anchored from the pre-clip derived instant: the clock holds exactly the
    // sim time it read the moment the clip began, and no later nowMs moves it.
    expect(deriveSimDays(after, 999_999)).toBe(frozenAt);
  });

  it('resolves an instant-dependent clip at the frozen clip-start instant', async () => {
    // `earthFlyout` opens on Earth's LIVE position. The play site freezes the
    // clock at clip start and must build the clip at THAT instant, so the shot
    // opens where Earth is drawn — not at the J2000 epoch the static registry
    // bakes. Drive the clock to a non-J2000 instant, start the clip, and assert
    // the seam receives a start target equal to that instant's Earth position
    // and DIFFERENT from J2000's.
    const seam = vi.fn<(clip: ClipData) => Promise<void>>().mockResolvedValue(undefined);
    const { store } = buildHarness(seam);

    // A paused manual clock at a non-J2000 instant makes the frozen instant
    // deterministic regardless of nowMs (paused ⇒ anchor.simDays verbatim).
    const SIM = CONST_J2000 + 200; // ~200 days along Earth's orbit
    store.dispatch(setSimDays({ simDays: SIM, nowMs: 1000 }));
    store.dispatch(pause({ nowMs: 1000 }));

    store.dispatch(startClip('earthFlyout'));
    await flush();

    expect(seam).toHaveBeenCalledTimes(1);
    const handed = seam.mock.calls[0]![0];
    // earthFlyout bakes a concrete start pose (not a 'live' capture).
    const start = handed.start;
    if (start === undefined || start === 'live') throw new Error('expected a baked start pose');
    const liveEarth = deriveBodyStates(SIM).get(asSceneBodyId('earth'))!.positionMpc;
    const j2000Earth = deriveBodyStates(CONST_J2000).get(asSceneBodyId('earth'))!.positionMpc;

    // Opened on the live instant's Earth, to sub-Mpc precision.
    expect(start.target[0]).toBeCloseTo(liveEarth[0]);
    expect(start.target[1]).toBeCloseTo(liveEarth[1]);
    expect(start.target[2]).toBeCloseTo(liveEarth[2]);
    // And NOT the J2000 pose the static registry would have baked — the whole
    // point of resolving at the frozen instant.
    expect(start.target).not.toEqual([j2000Earth[0], j2000Earth[1], j2000Earth[2]]);
  });

  it('restores live mode after a clip that started from live', async () => {
    const seam = vi.fn<(clip: ClipData) => Promise<void>>().mockResolvedValue(undefined);
    const { store } = buildHarness(seam);

    store.dispatch(goLive({ simDays: 2451545, nowMs: 100 }));
    expect(store.getState().time.mode).toBe('live');

    store.dispatch(startClip(CLIP_ID));
    await flush();
    await flush();

    const after = store.getState().time;
    expect(after.mode).toBe('live');
    expect(after.paused).toBe(false);
  });

  it('leaves a paused live clock paused at its instant after a clip, as the tour does', async () => {
    const seam = vi.fn<(clip: ClipData) => Promise<void>>().mockResolvedValue(undefined);
    const { store } = buildHarness(seam);
    store.dispatch(goLive({ simDays: 2451545, nowMs: 100 }));
    store.dispatch(pause({ nowMs: 100 }));

    store.dispatch(startClip(CLIP_ID));
    await flush();
    await flush();

    const after = store.getState().time;
    expect(after).toMatchObject({ mode: 'live', paused: true });
    expect(deriveSimDays(after, 999_999)).toBe(2451545);
  });

  it('restores manual playback after a clip, including the cancel path', async () => {
    // Blocking seam so the clip only ends via the explicit exitTakeover below.
    const seam = blockingSeam(() => {});
    const { store } = buildHarness(seam);

    // A manual clock, actively playing (not paused).
    store.dispatch(setRate({ rateIndex: 2, nowMs: 100 }));
    expect(store.getState().time).toMatchObject({ mode: 'manual', paused: false });

    store.dispatch(startClip(CLIP_ID));
    await flush();
    expect(store.getState().time.paused).toBe(true); // frozen for the clip

    // Exit the takeover — the finally restore must still run on this path.
    store.dispatch(exitTakeover());
    await flush();

    const after = store.getState().time;
    expect(after.mode).toBe('manual');
    expect(after.paused).toBe(false);
  });

  it('leaves an already-paused manual clock paused after a clip (no resume/goLive)', async () => {
    // A deliberately-paused manual clock must not be un-paused by a clip. The
    // finally-restore must dispatch neither `resume` nor `goLive` on this path.
    const seam = blockingSeam(() => {});
    const { store } = buildHarness(seam);

    // A manual clock that the user has paused.
    store.dispatch(setRate({ rateIndex: 2, nowMs: 100 }));
    store.dispatch(pause({ nowMs: 100 }));
    expect(store.getState().time).toMatchObject({ mode: 'manual', paused: true });

    // Spy after the pre-clip setup so only the saga's dispatches are counted.
    const dispatchSpy = vi.spyOn(store, 'dispatch');

    store.dispatch(startClip(CLIP_ID));
    await flush();
    expect(store.getState().time.paused).toBe(true); // still paused during the clip

    // Exit the takeover so the finally-restore runs on the clip's exit.
    store.dispatch(exitTakeover());
    await flush();

    const after = store.getState().time;
    expect(after.mode).toBe('manual');
    expect(after.paused).toBe(true);
    // No restore action un-paused the clock.
    const restored = dispatchSpy.mock.calls
      .map(([action]) => (action as { type: string }).type)
      .filter((t) => t === resume.type || t === goLive.type);
    expect(restored).toEqual([]);
  });

  describe('a clip that moves the clock (a tour beat played alone)', () => {
    const JD = 2_460_000;
    const NIGHT = JD + 0.4;

    // A paused manual clock; the seam stands in for the clip player firing `scene(clockTo(…))`.
    function pausedClockHarness(
      slide: (dispatch: (a: ReturnType<typeof clockTo>) => void) => Promise<void>,
    ) {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] });
      let dispatch: (a: ReturnType<typeof clockTo>) => void = () => {};
      const seam = vi
        .fn<(clip: ClipData) => Promise<void>>()
        .mockImplementation(() => slide(dispatch));
      const { store } = buildHarness(seam);
      dispatch = store.dispatch;
      store.dispatch(setSimDays({ simDays: JD, nowMs: performance.now() }));
      store.dispatch(pause({ nowMs: performance.now() }));
      const at = () => deriveSimDays(store.getState().time, performance.now());
      return { store, at };
    }

    afterEach(() => {
      vi.useRealTimers();
    });

    it('puts the clock back at the frozen instant, paused, when the clip ends', async () => {
      const { store, at } = pausedClockHarness((dispatch) => {
        dispatch(clockTo({ simDays: NIGHT, overSec: 10 }));
        return new Promise<void>((resolve) => setTimeout(resolve, 11_000));
      });

      store.dispatch(startClip('tourParkOpeningDwell'));
      await vi.advanceTimersByTimeAsync(12_000);

      expect(selectTakeoverSource(store.getState())).toBeNull();
      expect(store.getState().time).toMatchObject({ mode: 'manual', paused: true, profile: null });
      expect(at()).toBe(JD);
    });

    it('Esc mid clock slide puts the clock back and stops the slide', async () => {
      const { store, at } = pausedClockHarness((dispatch) => {
        dispatch(clockTo({ simDays: NIGHT, overSec: 30 }));
        return new Promise<void>(() => {});
      });

      store.dispatch(startClip('tourParkOpeningDwell'));
      await vi.advanceTimersByTimeAsync(5_000);
      expect(at()).toBeGreaterThan(JD);
      store.dispatch(exitTakeover());
      await vi.advanceTimersByTimeAsync(0);

      expect(store.getState().time).toMatchObject({ mode: 'manual', paused: true, profile: null });
      expect(at()).toBe(JD);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(at()).toBe(JD);
    });
  });
});
