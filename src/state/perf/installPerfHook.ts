/**
 * installPerfHook — expose `window.__cosmomapPerf` (the perf harness's single
 * seam) when the page runs in perf mode.
 *
 * Takes the engine HANDLE, never a copied reference: `engine.debug.timingService`
 * is a live getter that `initGpu`'s async IIFE swaps from a no-op stub to the
 * device-aware service AFTER `createEngine` returns, so a copy would point at the
 * stub forever. That is also why it installs from `useEngine`'s effect rather
 * than `main.tsx`. Outside perf mode the whole thing is a no-op.
 */

import { isPerfMode } from '../../utils/url/isPerfMode';
import { jsHeapBytes } from '../../utils/perf/jsHeapBytes';
import { cpuSpans } from '../../utils/perf/cpuSpans';
import { whenStablyReady } from '../lifecycle/whenStablyReady';
import {
  cancelCameraTween,
  clipTransportSet,
  commitCameraPose,
  setAutoRotate,
} from '../camera/cameraIntentSlice';
import { startClip } from '../camera/clipActions';
import { exitTakeover } from '../takeover/takeoverActions';
import { compileClip } from '../../services/engine/animation/compileClip';
import { clearSelection } from '../selection/selectionSlice';
import { setRenderStrategy } from '../settings/core/debugSlice';
import { requestTier } from '../tier/requestTier';
import { selectTier } from '../tier/selectors';
import { TIMED_SLOT_GROUPS } from '../../services/engine/frame/timing/timedSlotGroups';
import type { AppStore } from '../../store/types';
import type { EngineHandle } from '../../@types/engine/EngineHandle';
import type { CosmoMapPerfHook } from './@types/CosmoMapPerfHook';
import type { PerfWindow } from './@types/PerfWindow';
import type { PerfPose } from '../../@types/perf/PerfPose';
import type { PerfSample } from '../../@types/perf/PerfSample';
import type { RenderStrategy } from '../../@types/engine/frame/RenderStrategy';
import type { Tier } from '../../../packages/shared/src/@types/data/Tier';
import type { MemorySnapshot } from '../../@types/perf/MemorySnapshot';
import type { ClipId } from '../../@types/animation/ClipId';

// Per-frame yaw advance in radians; mirrors the camera slice's inline
// `initialState.autoRotate.rate`, which the slice does not export.
const PERF_AUTO_ROTATE_RATE = 0.000873;

// Delivered timing frames to discard before measuring. GPU timestamp readback lags
// the render by 1–2 frames (double-buffered staging), so right after a
// strategy/pose flip the first delivered frames still describe the PRIOR state —
// a stale group-key slot leaking into per-layer samples corrupts the floor estimate.
export const PERF_WARMUP_FRAMES = 3;

// Slot/layer name → render-step groupKey, handed across the `window.__cosmomapPerf`
// seam so the Node harness can bucket per-layer timings WITHOUT importing
// `timedSlots` — its transitive `.wesl?static` imports only resolve under Vite,
// so a `tsx` process would throw. Group-key rows map to themselves, so a merged-run
// group slot resolves through the same table as its per-layer children.
const SLOT_GROUPS: Readonly<Record<string, string>> = Object.fromEntries(
  TIMED_SLOT_GROUPS.flatMap((group) => group.rows.map((row) => [row.name, row.groupKey])),
);

// Hard-cut the camera to `pose.framed`: a benchmark wants an exact vantage, and
// the arm is committed as authored — re-spelling a body-parented pose on the
// world arm lands the right coordinates in the wrong frame (wrong host body,
// wrong atmosphere).
function setPose(store: AppStore, engine: EngineHandle, pose: PerfPose): Promise<void> {
  if (pose.clearFocus === true) {
    store.dispatch(clearSelection());
  }
  store.dispatch(cancelCameraTween());
  store.dispatch(commitCameraPose(pose.framed));
  store.dispatch(setAutoRotate({ active: true, rate: pose.rate ?? PERF_AUTO_ROTATE_RATE }));
  return engine.nextFrame();
}

function collectTimings(engine: EngineHandle, frames: number): Promise<PerfSample[]> {
  // Reject rather than subscribe when timing is a no-op stub: its `subscribe`
  // never emits, so subscribing would hang the harness inside `page.evaluate`
  // forever with no diagnostic.
  if (!engine.debug.timingService.enabled) {
    return Promise.reject(
      new Error(
        'perf: GPU timing service is disabled (no timestamp-query?) — cannot collect timings',
      ),
    );
  }
  return new Promise<PerfSample[]>((resolve) => {
    const samples: PerfSample[] = [];
    let delivered = 0;
    let measured = 0;
    const unsubscribe = engine.debug.timingService.subscribe((frame) => {
      // Sampling pumps its own window: auto-rotate wakes the render-on-demand
      // loop on the world arm only, so a body- or site-arm hold would deliver
      // no further frames and this promise would never settle.
      engine.debug.requestRender();
      delivered += 1;
      if (delivered <= PERF_WARMUP_FRAMES) return;
      // `frame` is the 0-based MEASURED-frame ordinal (post-warmup), the tag
      // `frameTotals` reconstructs per-frame GPU cost from downstream.
      for (const [slot, ms] of frame.perPassMs) {
        samples.push({ slot, ms, frame: measured });
      }
      measured += 1;
      if (measured >= frames) {
        unsubscribe();
        resolve(samples);
      }
    });
  });
}

// A frame's spans are whatever `cpuSpans` summed between two `nextFrame`
// resolutions; `requestRender` pumps the loop for the same reason as above.
async function collectCpu(engine: EngineHandle, frames: number): Promise<Record<string, number>[]> {
  const out: Record<string, number>[] = [];
  cpuSpans.on = true;
  try {
    for (let i = 0; i < PERF_WARMUP_FRAMES + frames; i++) {
      cpuSpans.ms.clear();
      engine.debug.requestRender();
      await engine.nextFrame();
      if (i >= PERF_WARMUP_FRAMES) out.push(Object.fromEntries(cpuSpans.ms));
    }
  } finally {
    cpuSpans.on = false;
  }
  return out;
}

// Frames a registry clip gets to resolve its foci and start before the scrub gives up.
const CLIP_START_FRAMES = 600;

// A scrub makes every frame a jump: the registry clip plays paused (its takeover body resolves
// it as `#clip=` does) and each frame seeks to the next t across its length, so `clip:tick`
// prices the seed and the fold. The seek is a `camera/` write, which wakes exactly one frame.
async function scrubClip(
  store: AppStore,
  engine: EngineHandle,
  id: ClipId,
  frames: number,
): Promise<Record<string, number>[]> {
  store.dispatch(startClip(id));
  for (let i = 0; store.getState().camera.intent.clip === null; i++) {
    if (i === CLIP_START_FRAMES) throw new Error(`perf: clip '${id}' never started`);
    engine.debug.requestRender();
    await engine.nextFrame();
  }
  const { durationSec } = compileClip(store.getState().camera.intent.clip!.data);
  const out: Record<string, number>[] = [];
  cpuSpans.on = true;
  try {
    for (let i = -PERF_WARMUP_FRAMES; i < frames; i++) {
      const atSec = (Math.max(0, i) / frames) * durationSec;
      store.dispatch(clipTransportSet({ kind: 'paused', atSec, camera: 'clip' }));
      cpuSpans.ms.clear();
      await engine.nextFrame();
      if (i >= 0) out.push(Object.fromEntries(cpuSpans.ms));
    }
  } finally {
    cpuSpans.on = false;
    store.dispatch(exitTakeover());
  }
  return out;
}

// A FRESH `whenStablyReady` rather than a per-source wait: the same engine-ready
// + loads-settled debounce that gates boot also detects a tier reload completing.
function setTier(store: AppStore, tier: Tier): Promise<void> {
  store.dispatch(requestTier(tier));
  return whenStablyReady(store);
}

export function installPerfHook(store: AppStore, engine: EngineHandle): void {
  if (!isPerfMode()) return;
  const hook: CosmoMapPerfHook = {
    setPose: (pose: PerfPose) => setPose(store, engine, pose),
    setStrategy: (s: RenderStrategy) => store.dispatch(setRenderStrategy(s)),
    collectTimings: (frames: number) => collectTimings(engine, frames),
    collectCpu: (frames: number) => collectCpu(engine, frames),
    scrubClip: (id: ClipId, frames: number) => scrubClip(store, engine, id, frames),
    setTier: (tier: Tier) => setTier(store, tier),
    getTier: () => selectTier(store.getState()),
    memory: (): MemorySnapshot => ({ gpu: engine.debug.gpuMemory(), jsHeapBytes: jsHeapBytes() }),
    slotGroups: SLOT_GROUPS,
  };
  (window as PerfWindow).__cosmomapPerf = hook;
}
