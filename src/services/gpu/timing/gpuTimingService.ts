/**
 * gpuTimingService — owns a single shared GPUQuerySet + resolve buffer
 * + two double-buffered staging buffers, exposes a no-side-effect API
 * for the renderFrame orchestrator.
 *
 * ### Architecture (see spec for full rationale)
 *
 *   ┌──────────────────────────────────────────────────────────────┐
 *   │ GPUQuerySet (32 × timestamp slots)                           │
 *   │   ↑ writes (per-pass beginningOf / endOfPassWriteIndex)      │
 *   │                                                              │
 *   │ Resolve buffer  (32 × u64, COPY_DST | QUERY_RESOLVE)         │
 *   │   ← resolveQuerySet(querySet, 0, 32, resolve, 0)             │
 *   │                                                              │
 *   │ Staging buffers ×2  (32 × u64, COPY_DST | MAP_READ)          │
 *   │   ← copyBufferToBuffer(resolve, 0, staging[ctx.slot], 0,256) │
 *   │   ↓ device.queue submits; staging.mapAsync() later resolves  │
 *   │ ▼                                                            │
 *   │ decodeTimestampBuffer(...) → Map<slot, ms>                   │
 *   │ ▼                                                            │
 *   │ subscribers(frame: GpuTimingFrame)                           │
 *   └──────────────────────────────────────────────────────────────┘
 *
 * Double-buffering matters because a frame's `mapAsync` doesn't
 * resolve immediately — it resolves once the GPU has executed every
 * submitted command up to and including the buffer's copy target,
 * which is typically 1–2 frames after submit.  Without two buffers
 * the next frame's resolve would race against the still-mapped one.
 *
 * ### Sentinel guarantee
 *
 * The decoder treats `(begin === 0n && end === 0n)` as "this slot
 * didn't run".  We rely on staging buffers starting zeroed and being
 * implicitly re-zeroed via the GPU's resolveQuerySet (which writes
 * only the slots the pass touched; untouched slots stay at their
 * zero-init value because the staging buffer was zero-initialised on
 * allocation).
 *
 * ### No-op mode
 *
 * When `device.features.has('timestamp-query')` is false, the
 * constructor short-circuits before any GPU resources are allocated;
 * when the query set cannot be made, it returns the same stub.
 * Every method returns a sensible stub so callers can drop
 * `descriptorFor(slot)` into a pass descriptor unconditionally.
 */

import type { GpuTimingService } from '../../../@types/gpu/timing/GpuTimingService';
import type { GpuTimingFrame } from '../../../@types/gpu/timing/GpuTimingFrame';
import type { TimingFrameContext } from '../../../@types/gpu/timing/TimingFrameContext';
import type { TimingSlotName } from '../../../@types/gpu/timing/TimingSlotName';
import { buildTimingSlotMap } from './buildTimingSlotMap';
import { decodeTimestampBuffer } from './decodeTimestampBuffer';

/**
 * Build a no-op timing service that allocates no GPU resources.
 *
 * Used in two situations:
 *   1. Engine state's eager initial value — `state.gpu.timingService`
 *      is non-nullable, but the GPU device isn't available until
 *      `initGpu` runs.  Initializing with this stub gives the field
 *      a valid no-op handle for the brief bootstrap window.
 *   2. The `wanted: false` branch of `createGpuTimingService`, when
 *      the URL gate is off or the adapter lacks `timestamp-query`,
 *      and its fallback when the query set cannot be made.
 *
 * Subscribers are still recorded so `subscribe`/unsubscribe behave
 * deterministically — they just never fire.
 */
export function createDisabledGpuTimingService(): GpuTimingService {
  const listeners = new Set<(frame: GpuTimingFrame) => void>();
  return {
    enabled: false,
    beginFrame(): TimingFrameContext {
      return { frameIndex: 0, stagingSlot: 0 };
    },
    descriptorFor(): GPURenderPassTimestampWrites | undefined {
      return undefined;
    },
    endFrame(): void {
      /* no-op */
    },
    subscribe(listener): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    destroy(): void {
      listeners.clear();
    },
  };
}

const QUERY_SET_ERROR_SCOPES: readonly GPUErrorFilter[] = [
  'validation',
  'out-of-memory',
  'internal',
];

export async function createGpuTimingService(
  device: GPUDevice,
  wanted: boolean,
  slotNames: readonly string[],
): Promise<GpuTimingService> {
  // Disabled iff the caller didn't opt in OR the adapter lacks the
  // feature.  Returning the disabled stub collapses availability
  // branching to one site — consumers gate with a single
  // `if (timingService.enabled)` instead of juggling null + flag
  // checks at every call site.  No GPU resources are allocated.
  if (!wanted || !device.features.has('timestamp-query')) {
    return createDisabledGpuTimingService();
  }
  const listeners = new Set<(frame: GpuTimingFrame) => void>();

  // Slot→(begin, end) index map, derived from the injected name list
  // (the FRAME program's `TIMED_SLOTS`).  The query set is sized to exactly
  // fit it — two timestamp indices per slot.  Deriving both from one list
  // means a layer that joins the content-layer registry grows the query set
  // and acquires a slot with no edit here.
  const slotIndices = buildTimingSlotMap(slotNames);
  const querySetSize = slotNames.length * 2;
  const bufferBytes = querySetSize * 8;

  // ── Active mode: allocate GPU resources once ─────────────────────
  // Metal shares a small pool of counter sample buffers between every tab of the browser; when
  // it runs dry the set comes back invalid, and a pass or resolve naming it fails its whole
  // frame (a blank canvas). So the set is made under error scopes, and a failure runs disabled.
  for (const filter of QUERY_SET_ERROR_SCOPES) device.pushErrorScope(filter);
  const querySet = device.createQuerySet({
    type: 'timestamp',
    count: querySetSize,
    label: 'gpuTimingService.querySet',
  });
  const errors = await Promise.all(QUERY_SET_ERROR_SCOPES.map(() => device.popErrorScope()));
  if (errors.some((error) => error !== null)) {
    querySet.destroy();
    return createDisabledGpuTimingService();
  }

  const resolveBuffer = device.createBuffer({
    size: bufferBytes,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC | GPUBufferUsage.QUERY_RESOLVE,
    label: 'gpuTimingService.resolve',
  });

  const stagingBuffers: [GPUBuffer, GPUBuffer] = [
    device.createBuffer({
      size: bufferBytes,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      label: 'gpuTimingService.staging[0]',
    }),
    device.createBuffer({
      size: bufferBytes,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      label: 'gpuTimingService.staging[1]',
    }),
  ];
  const inFlight: [boolean, boolean] = [false, false];

  // Pre-built per-slot descriptors.  The slot mapping is static, so
  // each descriptor object is constructed once and reused per frame.
  // A slot claimed by several passes in one frame (a cubemap capture's whole bake) is one
  // contiguous span: the first claim writes begin+end, repeats write end only, so the last
  // end wins.
  const slotDescriptors = new Map<TimingSlotName, GPURenderPassTimestampWrites>();
  const endOnlyDescriptors = new Map<TimingSlotName, GPURenderPassTimestampWrites>();
  for (const [slot, [begin, end]] of slotIndices) {
    slotDescriptors.set(slot, {
      querySet,
      beginningOfPassWriteIndex: begin,
      endOfPassWriteIndex: end,
    });
    endOnlyDescriptors.set(slot, { querySet, endOfPassWriteIndex: end });
  }

  // timestampPeriod is a per-queue scalar (nanoseconds per tick).
  // Most desktop adapters expose 1.0; some browsers expose a coarse
  // value (38.5 typical) for fingerprint resistance.
  const timestampPeriod =
    (device.queue as GPUQueue & { timestampPeriod?: number }).timestampPeriod ?? 1;

  let nextFrameIndex = 0;
  let nextStagingSlot: 0 | 1 = 0;
  let destroyed = false;

  // Tracks which slots actually had a `descriptorFor(slot)` call this
  // frame.  Reset to a fresh Set at every `beginFrame`.  Captured by
  // reference into each frame's `endFrame` closure so the async
  // `mapAsync` chain can filter the decoded map against "passes that
  // intended to be timed this frame".
  //
  // Why this is necessary: the GPUQuerySet retains stale tick values
  // across frames.  When a pass is gated off (e.g. user toggles
  // filaments), its slot pair in the query set keeps the LAST written
  // values — the next frame's `resolveQuerySet` reads them as if the
  // pass had just run.  Without this filter, idle rows in the
  // DebugPanel would silently show the last-active rolling avg as if
  // it were live.  Each frame's "did this pass attach `timestampWrites`"
  // signal is exactly the set of `descriptorFor` calls between
  // `beginFrame` and `endFrame`.
  let consumedSlots = new Set<TimingSlotName>();

  function beginFrame(): TimingFrameContext {
    const ctx: TimingFrameContext = {
      frameIndex: nextFrameIndex,
      stagingSlot: nextStagingSlot,
    };
    nextFrameIndex++;
    nextStagingSlot = nextStagingSlot === 0 ? 1 : 0;
    // Allocate a fresh set per frame so `endFrame`'s `.then` closure
    // can capture this frame's reference without worrying that later
    // frames will mutate it.
    consumedSlots = new Set<TimingSlotName>();
    return ctx;
  }

  function descriptorFor(slot: TimingSlotName): GPURenderPassTimestampWrites | undefined {
    if (destroyed) return undefined;
    // Record the intent to time this pass.  The pass orchestrator only
    // calls `descriptorFor` for passes whose `enabled()` returned true,
    // so this set matches the live "this frame's measured passes" set.
    const repeat = consumedSlots.has(slot);
    consumedSlots.add(slot);
    return (repeat ? endOnlyDescriptors : slotDescriptors).get(slot);
  }

  function endFrame(ctx: TimingFrameContext, encoder: GPUCommandEncoder): void {
    if (destroyed) return;
    // If the destination staging buffer is still mapped from a previous
    // frame (mapAsync hasn't resolved yet), skip this frame's resolve.
    if (inFlight[ctx.stagingSlot]) return;

    encoder.resolveQuerySet(querySet, 0, querySetSize, resolveBuffer, 0);
    encoder.copyBufferToBuffer(resolveBuffer, 0, stagingBuffers[ctx.stagingSlot], 0, bufferBytes);

    inFlight[ctx.stagingSlot] = true;
    const slot = ctx.stagingSlot;
    const capturedFrameIndex = ctx.frameIndex;
    const buf = stagingBuffers[slot];
    // Capture the current frame's consumed-slots set by reference.
    // `beginFrame` allocates a fresh Set per frame, so this captured
    // reference is unaffected by subsequent frames.
    const frameConsumed = consumedSlots;

    // Defer the `mapAsync` call to a microtask so it runs AFTER the
    // caller's `device.queue.submit(...)` returns.  Calling `mapAsync`
    // synchronously here would transition the buffer into PendingMap
    // state, but the encoder we just recorded into still has a pending
    // `copyBufferToBuffer` command targeting this same buffer — submit
    // would then fail validation ("used in submit while mapped").
    //
    // The microtask runs after the current synchronous JS frame
    // completes; renderFrame calls `queue.submit` immediately after
    // `endFrame` returns, so by the time the microtask fires, the
    // copy command is queued on the GPU timeline and `mapAsync` can
    // safely transition the buffer.
    void Promise.resolve()
      .then(() => {
        if (destroyed) return undefined;
        return buf.mapAsync(GPUMapMode.READ);
      })
      .then(() => {
        if (destroyed) return;
        const mapped = buf.getMappedRange();
        // Copy out the mapped bytes before unmap so the listener pump
        // can decode after the buffer is unmapped.
        const copy = mapped.slice(0);
        buf.unmap();

        // Decode every slot the GPU wrote to (some of which are stale
        // values from previous frames where the pass was still active),
        // then filter to the slots this frame actually consumed via
        // `descriptorFor`.  See `consumedSlots` declaration for why.
        const decoded = decodeTimestampBuffer(copy, timestampPeriod, slotIndices);
        const perPassMs = new Map<TimingSlotName, number>();
        for (const [s, ms] of decoded) {
          if (frameConsumed.has(s)) perPassMs.set(s, ms);
        }

        // Materialise the listener set into an array before dispatch
        // so an unsubscribe inside a listener doesn't mutate the
        // iterator we're walking.
        const snapshot = Array.from(listeners);
        const frame: GpuTimingFrame = {
          frameIndex: capturedFrameIndex,
          perPassMs,
        };
        for (const l of snapshot) l(frame);
      })
      .catch(() => {
        // Device-lost or destroyed-mid-map: silently drop.
      })
      .finally(() => {
        inFlight[slot] = false;
      });
  }

  function subscribe(listener: (frame: GpuTimingFrame) => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function destroy(): void {
    if (destroyed) return;
    destroyed = true;
    listeners.clear();
    querySet.destroy();
    resolveBuffer.destroy();
    stagingBuffers[0].destroy();
    stagingBuffers[1].destroy();
  }

  return {
    enabled: true,
    beginFrame,
    descriptorFor,
    endFrame,
    subscribe,
    destroy,
  };
}
