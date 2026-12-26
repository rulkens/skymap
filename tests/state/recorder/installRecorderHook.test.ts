// @vitest-environment jsdom
/**
 * installRecorderHook — the `window.__cosmomapRecorder` seam the recorder
 * harness drives through.
 *
 * The store is the REAL `rootReducer` behind a plain `configureStore` (the
 * tourBodySaga suite's buildStore pattern) — no saga middleware, because these
 * tests drive the takeover slice directly (`takeoverStarted` / `takeoverEnded`
 * stand in for `runTakeoverSaga`'s writes) and running the real root saga would
 * need the whole engine context. A recording middleware captures dispatched
 * actions so the `startTour` payload contract (`{ id, beats }`) is asserted
 * on the actual action, not on state.
 *
 * `isCinemaMode` is module-mocked (same technique as App.cinema.test.tsx):
 * the installer reads it per call, so flipping `mockReturnValue` covers both
 * the gate's no-op branch and the installed branch in one file.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { configureStore, type Middleware, type UnknownAction } from '@reduxjs/toolkit';

import { rootReducer } from '../../../src/store/rootReducer';
import { installRecorderHook } from '../../../src/state/recorder/installRecorderHook';
import { startTour } from '../../../src/state/tour/tourActions';
import { takeoverStarted, takeoverEnded } from '../../../src/state/takeover/takeoverActions';
import { startClip } from '../../../src/state/camera/clipActions';
import { clipStarted, clipEnded } from '../../../src/state/camera/cameraIntentSlice';
import { engineLoadProgressChanged } from '../../../src/state/engine/engineSlice';
import { DEFAULT_ORIENTATION } from '../../../src/data/defaults';
import { isCinemaMode } from '../../../src/utils/url/isCinemaMode';
import type { CosmoMapRecorderHook } from '../../../src/@types/recorder/CosmoMapRecorderHook';
import type { RecorderWindow } from '../../../src/@types/recorder/RecorderWindow';
import type { BeatRange } from '../../../src/@types/animation/tour/BeatRange';
import type { ClipData } from '../../../src/@types/animation/ClipData';

vi.mock('../../../src/utils/url/isCinemaMode', () => ({
  isCinemaMode: vi.fn<() => boolean>(() => false),
}));

const getHook = (): CosmoMapRecorderHook | undefined =>
  (window as RecorderWindow).__cosmomapRecorder;

// Real reducer + a recording middleware, so tests can assert on the exact
// actions the hook dispatches while state transitions stay authentic.
function buildStore() {
  const actions: UnknownAction[] = [];
  const record: Middleware = () => (next) => (action) => {
    actions.push(action as UnknownAction);
    return next(action);
  };
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefault) => getDefault().concat(record),
  });
  return { store, actions };
}

describe('installRecorderHook', () => {
  beforeEach(() => {
    delete (window as RecorderWindow).__cosmomapRecorder;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('installRecorderHook is a no-op outside cinema mode', () => {
    vi.mocked(isCinemaMode).mockReturnValue(false);
    const { store } = buildStore();

    installRecorderHook(store);

    expect(getHook()).toBeUndefined();
  });

  it('installRecorderHook exposes the hook in cinema mode', () => {
    vi.mocked(isCinemaMode).mockReturnValue(true);
    const { store } = buildStore();

    installRecorderHook(store);

    const hook = getHook();
    expect(hook).toBeDefined();
    expect(typeof hook?.startTour).toBe('function');
  });

  it('startTour dispatches tour/start and resolves when the tour ends', async () => {
    vi.mocked(isCinemaMode).mockReturnValue(true);
    const { store, actions } = buildStore();
    installRecorderHook(store);
    const hook = getHook();
    if (!hook) throw new Error('hook not installed');

    const beats: BeatRange = { from: 1, to: 2 };
    const done = hook.startTour('demo', beats);
    let settled = false;
    void done.then(() => {
      settled = true;
    });

    // The hook dispatches through the real action creator — the payload
    // carries both the id and the beat window.
    const dispatched = actions.find((action) => action.type === startTour.type) as
      | ReturnType<typeof startTour>
      | undefined;
    expect(dispatched).toBeDefined();
    expect(dispatched?.payload).toEqual({ id: 'demo', beats: { from: 1, to: 2 } });

    // The bracket's writes, driven directly: activation must not resolve it...
    store.dispatch(takeoverStarted({ kind: 'tour', id: 'demo' }));
    await Promise.resolve();
    expect(settled).toBe(false);

    // ...the takeover-ended signal must.
    store.dispatch(takeoverEnded());
    await expect(done).resolves.toBeUndefined();
  });

  it('startTour rejects when a tour is already active', async () => {
    vi.mocked(isCinemaMode).mockReturnValue(true);
    const { store, actions } = buildStore();
    installRecorderHook(store);
    const hook = getHook();
    if (!hook) throw new Error('hook not installed');

    // Tour A is running (the bracket's activation write, driven directly). A
    // supersede never emits takeoverEnded for the cancelled run, so
    // an overlapping call could not attribute the eventual end — the hook is
    // single-flight and must refuse loudly instead of resolving on tour B.
    store.dispatch(takeoverStarted({ kind: 'tour', id: 'demo' }));
    const dispatchedBefore = actions.filter((action) => action.type === startTour.type).length;

    await expect(hook.startTour('webShowcase')).rejects.toThrow(
      'startTour called while a tour is already active',
    );

    // The refused call must not have dispatched a superseding tour/start.
    const dispatchedAfter = actions.filter((action) => action.type === startTour.type).length;
    expect(dispatchedAfter).toBe(dispatchedBefore);
  });

  it('startClip dispatches clip/start and resolves when the clip ends', async () => {
    vi.mocked(isCinemaMode).mockReturnValue(true);
    const { store, actions } = buildStore();
    installRecorderHook(store);
    const hook = getHook();
    if (!hook) throw new Error('hook not installed');

    const clipData: ClipData = { timeline: [] };
    const done = hook.startClip('flyout');
    let settled = false;
    void done.then(() => {
      settled = true;
    });

    // `startClip` is `createAction('clip/start', (id) => ({ payload: id }))` —
    // the payload is the bare id, not an object wrapping it.
    const dispatched = actions.find((action) => action.type === startClip.type) as
      | ReturnType<typeof startClip>
      | undefined;
    expect(dispatched).toBeDefined();
    expect(dispatched?.payload).toBe('flyout');

    // Activation must not resolve it...
    store.dispatch(
      clipStarted({ data: clipData, frame: DEFAULT_ORIENTATION, by: 'player', atEnd: 'revert' }),
    );
    await Promise.resolve();
    expect(settled).toBe(false);

    // ...the clip-ended signal must.
    store.dispatch(clipEnded());
    await expect(done).resolves.toBeUndefined();
  });

  it('startClip does not resolve on store updates before the clip becomes active', async () => {
    vi.mocked(isCinemaMode).mockReturnValue(true);
    const { store } = buildStore();
    installRecorderHook(store);
    const hook = getHook();
    if (!hook) throw new Error('hook not installed');

    const done = hook.startClip('flyout');
    let settled = false;
    void done.then(() => {
      settled = true;
    });

    // See `runClip`'s comment in installRecorderHook.ts for why this window exists.
    store.dispatch(engineLoadProgressChanged({ loadedBytes: 1, totalBytes: 10, inFlightCount: 1 }));
    await Promise.resolve();
    expect(settled).toBe(false);
  });

  it('startClip rejects when a clip is already active', async () => {
    vi.mocked(isCinemaMode).mockReturnValue(true);
    const { store, actions } = buildStore();
    installRecorderHook(store);
    const hook = getHook();
    if (!hook) throw new Error('hook not installed');

    const clipData: ClipData = { timeline: [] };
    // Clip A is running (the player's activation write, driven directly).
    store.dispatch(
      clipStarted({ data: clipData, frame: DEFAULT_ORIENTATION, by: 'player', atEnd: 'revert' }),
    );
    const dispatchedBefore = actions.filter((action) => action.type === startClip.type).length;

    await expect(hook.startClip('earthFlyout')).rejects.toThrow(
      'startClip called while a clip is already active',
    );

    // The refused call must not have dispatched a superseding clip/start.
    const dispatchedAfter = actions.filter((action) => action.type === startClip.type).length;
    expect(dispatchedAfter).toBe(dispatchedBefore);
  });
});
