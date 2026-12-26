/**
 * Viewport — owns the <canvas> and the rAF frame driver; delegates
 * pointer/wheel input to `createViewportInput` (../input), applying its
 * hover/drag-handle state to the box-preview draw call. The scene itself
 * (device, harness, render graph, preview buffer) lives in `resources`
 * (`RenderResources`), created here and handed to `watchSceneSaga` via
 * `registerSagaContext` — the saga owns every write to it, this component
 * only reads it each frame. `resources.epoch` is how the store subscriber
 * below notices a rebuild landed, to reset per-scene bookkeeping.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import type { ProbeEnergy } from '../../../@types/view/ProbeEnergy';
import type { RendererId } from '../../../@types/view/RendererId';
import { resizeCanvasToDisplay } from '../../../../shared/src/services/gpu/device';
import { hasUrlGate } from '../../../../shared/src/utils/url/hasUrlGate';
import { deriveGridBox } from '../../grid/deriveGridBox';
import { createViewportInput } from '../../input/createViewportInput';
import { cameraViewFor } from '../../render/camera/cameraViewFor';
import { effectiveVolpathDivisor } from '../../render/effectiveVolpathDivisor';
import { createRenderResources } from '../../render/renderResources';
import { volpathKeyFor } from '../../render/volpathKeyFor';
import { gridShapeKeyFor } from '../../state/grid/gridShapeKeyFor';
import { selectSimStepMode } from '../../state/sim/selectSimStepMode';
import { incrementStep, setStepsPerSecond } from '../../state/sim/simSlice';
import { setFps } from '../../state/view/viewSlice';
import { storeWriteIsDirty } from '../../store/storeWriteIsDirty';
import type { RegisterSagaContext, WorkbenchStore } from '../../store/types';
import { frameNeedsRender } from './utils/frameNeedsRender';
import { BOX_PREVIEW_MS } from './data/boxPreviewMs.constant';
import { CANVAS_STYLE } from './data/canvasStyle.constant';
import { CONTRAST } from './data/contrast.constant';
import { EXPOSURE } from './data/exposure.constant';
import { FPS_PUSH_INTERVAL_MS } from './data/fpsPushIntervalMs.constant';
import { MAX_STEPS_IN_FLIGHT } from './data/maxStepsInFlight.constant';
import { STEP_RATE_WINDOW_MS } from './data/stepRateWindowMs.constant';
import { stepsPerSecondOf } from './utils/stepsPerSecondOf';
import { traceViewFor } from './utils/traceViewFor';
import { SETTLE_MS } from '../../render/settleMs.constant';
import { disposeScene } from '../../render/disposeScene';

/**
 * `?probe`-only hooks for probeGpuErrors.ts's energy smoke test. `__mcpmProbeEnergy` is a
 * getter, read at call time: the step count and the latest histogram sample.
 * `__mcpmProbeStepLimit`, set by the probe, keeps the frame loop from stepping past that
 * count, so the sample lands at an exact step however fast the sim runs.
 * `__mcpmProbeReady` is set by `watchSceneSaga`, on a completed harness build.
 */
type ProbeWindow = {
  __mcpmProbeEnergy?: () => ProbeEnergy;
  __mcpmProbeStepLimit?: number;
};

export type ViewportProps = {
  readonly store: WorkbenchStore;
  readonly registerSagaContext: RegisterSagaContext;
};

function Viewport({ store, registerSagaContext }: ViewportProps): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    // Re-typed (not just narrowed) so nested closures below don't need to
    // re-check nullability — TS doesn't carry a `const` narrowing across a
    // function-declaration boundary the way it does for arrow functions.
    const canvas: HTMLCanvasElement = canvasEl;

    const resources = createRenderResources();

    let disposed = false;
    let rafHandle = 0;
    let lastGridShapeKey = JSON.stringify(gridShapeKeyFor(store.getState()));
    let boxPreviewUntil = 0;
    // Nulled on every renderer change and scene rebuild — entering the path tracer
    // always differs from null, so it always starts from a fresh accumulation, per the
    // accumulation contract (task-V2A-report.md).
    let lastVolpathKey: string | null = null;
    // Task FLE: the interaction-priority boost trigger — was camera-only (a per-frame
    // `cam` JSON comparison), now ANY UI store write (see the subscriber below), fanned
    // out to the path tracer AND raymarch divisors and the sim step cadence, all through
    // the same effectiveVolpathDivisor(userValue, msSinceInteraction) shape. -Infinity so
    // boot never reads as "mid-interaction".
    let lastInteractionMs = -Infinity;
    // -1 sentinel: skips the first frame's delta, which spans the async catalog
    // load + harness build and would otherwise seed the EMA with a huge bogus dt.
    let lastFrameTime = -1;
    let fpsEma = 0;
    let lastFpsPushTime = 0;
    let lastPushedFps = 0;
    // The rolling steps/s readout: GPU completion times over the last STEP_RATE_WINDOW_MS, plus
    // the one just before, which tells stepsPerSecondOf the series spans the whole window.
    const stepTimes: number[] = [];
    let lastStepRatePushTime = 0;
    let stepsInFlight = 0;
    // A step finished on the GPU since the last render: while the sim runs, the trace only
    // changes then. Drawn at most `view.drawsPerSecond` times a second, since a raymarch
    // costs about as much as a step. Cleared only by a draw, so a pause still shows the last
    // steps once the interval runs out.
    let stepLanded = false;
    let lastDrawMs = -Infinity;
    // Task FLE: render-on-demand. Set by the store subscriber (storeWriteIsDirty,
    // fps-write excluded) and by pointer/wheel events on the canvas below; consumed
    // and cleared once per frame() tick. Starts true so the very first frame — whatever
    // it finds in `resources` — always draws.
    let dirty = true;
    let lastDirtyCheckState = store.getState();
    // Reset alongside the accumulator itself (same volpathKey edge, below) — see
    // ViewSlice.d.ts's pathTracer.sampleCap doc comment.
    let volpathSampleCount = 0;
    // The epoch this component last reacted to — `watchSceneSaga` bumps `resources.epoch`
    // on every dispose (including a no-op one), so a mismatch here means a rebuild landed
    // (or tore down) since the last time the subscriber checked.
    let lastSeenEpoch = resources.epoch;

    // `store` is the App.tsx-memoized instance for this component's whole
    // lifetime, so installing the getter once here (rather than per-build) is enough.
    const probeWindow = hasUrlGate('probe') ? (window as unknown as ProbeWindow) : undefined;
    if (probeWindow) {
      probeWindow.__mcpmProbeEnergy = () => {
        const { sim, histogram } = store.getState();
        return {
          stepCount: sim.stepCount,
          sampleStep: histogram.history.at(-1)?.stepCount,
          meanLogTraceAtPoints: histogram.meanLogTraceAtPoints,
        };
      };
    }

    const frame = (): void => {
      if (disposed) return;
      const s = store.getState();
      if (s.view.deviceLost) return; // stop for good — watchSceneSaga's device-lost watcher fired
      rafHandle = requestAnimationFrame(frame);
      // No scene yet (mid-rebuild, or the pre-boot gap before the first catalogLoaded) —
      // keep polling so the loop is already running the instant `resources` fills in.
      if (!resources.gpu || !resources.graph) return;
      // h is null in the empty-catalog scene — every field-fed block below
      // (sim step, layer draws, palette re-attach) checks it; camera, gizmo
      // wireframe and tonemap run either way.
      const gpu = resources.gpu;
      const h = resources.harness;
      const graph = resources.graph;

      const now = performance.now();
      // The one per-frame input-apply site (task: input-port): camera-gesture steps
      // fold into `input`'s register here rather than dispatching per pointermove.
      // Feeds the SAME interaction-priority boost as a store write (below) — without
      // this, orbiting/panning/zooming the camera would never trip the boost, since
      // the register no longer dispatches until the gesture ends.
      if (input.drain()) {
        dirty = true;
        lastInteractionMs = now;
      }
      // Sim pauses outright while an interaction is fresh (same window as the divisor
      // boost below): a step on a large cube can cost ~300ms of unpreemptible GPU
      // time, so throttling its cadence still hitches every drag — only not stepping
      // keeps the canvas fluid. Resumes SETTLE_MS after the last input. Also held while
      // watchDepositWarmupSaga converges the frozen field.
      const stepMode = selectSimStepMode(s);
      if (!h || !s.sim.running || stepMode === 'warmingUp' || now - lastInteractionMs < SETTLE_MS) {
        // A pause must not fold into the average; the readout keeps its last value.
        stepTimes.length = 0;
      } else {
        // Gated on GPU completion, not on rAF: a step shorter than a frame would
        // otherwise queue one per frame however long the GPU takes to run it. Filled to
        // the cap in one tick: the next tick waits on this tick's present, which sits
        // behind the queued steps, so one step per tick left the GPU idle between ticks.
        const stepLimit = probeWindow?.__mcpmProbeStepLimit ?? Infinity;
        while (stepsInFlight < MAX_STEPS_IN_FLIGHT && store.getState().sim.stepCount < stepLimit) {
          h.step(s.sim.params, stepMode === 'frozen');
          store.dispatch(incrementStep());
          stepsInFlight += 1;
          void gpu.device.queue.onSubmittedWorkDone().then(() => {
            stepsInFlight -= 1;
            stepLanded = true;
            const doneMs = performance.now();
            stepTimes.push(doneMs);
            while (stepTimes.length > 1 && stepTimes[1]! <= doneMs - STEP_RATE_WINDOW_MS)
              stepTimes.shift();
            // A span floor, not a count: the steps still in flight when a pause clears the
            // window land a fraction of a ms apart, and would read as thousands of steps/s.
            const spanMs = doneMs - stepTimes[0]!;
            if (
              spanMs >= FPS_PUSH_INTERVAL_MS &&
              doneMs - lastStepRatePushTime >= FPS_PUSH_INTERVAL_MS
            ) {
              lastStepRatePushTime = doneMs;
              store.dispatch(setStepsPerSecond(stepsPerSecondOf(stepTimes, STEP_RATE_WINDOW_MS)));
            }
          });
        }
      }

      const gridShapeKey = JSON.stringify(gridShapeKeyFor(s));
      if (gridShapeKey !== lastGridShapeKey) {
        lastGridShapeKey = gridShapeKey;
        boxPreviewUntil = now + BOX_PREVIEW_MS;
      }

      // Task FLE: the DOM read has to run every tick, idle or not — it's the only
      // place a pure window resize (no store write) would ever get noticed.
      // graph.resize (the expensive half, reallocating GPU targets) waits below for
      // an actual render; it no-ops on an unchanged size anyway (RenderGraph.ts).
      if (resizeCanvasToDisplay(canvas)) dirty = true;
      const frameDirty = dirty;
      dirty = false;
      // The interaction-boost settle deadline joins the hold term too: raymarch (below)
      // has no accumulator of its own to keep re-drawing through the boost window the
      // way the path tracer's sample-cap check does, so without this the LAST frame
      // drawn while boosted — coarse divisor — would just stay on screen forever once
      // no further UI write comes in to wake the loop back up.
      const holdUntilMs = Math.max(boxPreviewUntil, lastInteractionMs + SETTLE_MS);
      const needsRender = frameNeedsRender({
        dirty: frameDirty,
        stepLanded,
        drawsPerSecond: s.view.drawsPerSecond,
        lastDrawMs,
        pathTracerOn: h !== null && s.view.renderer === 'pathTracer',
        pathTracerSampleCount: volpathSampleCount,
        pathTracerSampleCap: s.view.pathTracer.sampleCap,
        holdUntilMs,
        nowMs: now,
      });
      if (!needsRender) {
        // Idle: reseed the EMA sentinel so the next LIVE frame's delta doesn't fold
        // this gap in as a bogus multi-second frame time — same idiom the epoch reset
        // (subscriber, below) uses on a fresh rebuild. The FPS badge itself is
        // untouched: it keeps showing the last live reading rather than decaying
        // toward zero while idle.
        lastFrameTime = -1;
        return;
      }
      stepLanded = false;
      lastDrawMs = now;

      if (lastFrameTime >= 0) {
        const dt = now - lastFrameTime;
        fpsEma = fpsEma === 0 ? dt : fpsEma * 0.9 + dt * 0.1;
        if (fpsEma > 0 && now - lastFpsPushTime >= FPS_PUSH_INTERVAL_MS) {
          const fpsRounded = Math.round(1000 / fpsEma);
          if (fpsRounded !== lastPushedFps) {
            lastPushedFps = fpsRounded;
            store.dispatch(setFps(fpsRounded));
          }
          lastFpsPushTime = now;
        }
      }
      lastFrameTime = now;

      graph.resize(canvas.width, canvas.height);
      // Every renderer reads the trace, so the decay steps still owe is applied first.
      h?.flushTrace();

      const encoder = gpu.device.createCommandEncoder({ label: 'mcpm-workbench-frame' });
      const cam = cameraViewFor(input.getCameraPose(), [canvas.width, canvas.height]);
      // One renderer, then the galaxy dots, over one clear. The clear is unconditional:
      // the empty-catalog scene (no harness) draws nothing and must be black.
      graph.clear(encoder);
      if (h) {
        // Every renderer's divisor takes the same interaction boost — coarser
        // while a UI write is fresh, the user's own setting once it settles.
        const sinceInteractionMs = now - lastInteractionMs;
        const drawRenderer: Readonly<Record<RendererId, () => void>> = {
          raymarch: () => {
            const divisor = effectiveVolpathDivisor(s.view.raymarch.divisor, sinceInteractionMs);
            // previewPacked wants the packed cube, but only while it is still the
            // pack of THIS stepCount — `watchPreviewPackedSaga` disposes a stale one,
            // so this is a pure read; the fallback IS the live trace, not a blank frame.
            if (
              s.view.raymarch.previewPacked &&
              graph.hasPreviewTrace() &&
              s.view.raymarch.previewPackedAtStep === s.sim.stepCount
            ) {
              graph.drawPreviewTrace(encoder, traceViewFor(s, h.box, cam), divisor);
            } else {
              graph.drawTrace(encoder, traceViewFor(s, h.box, cam), divisor);
            }
          },
          agents: () =>
            graph.drawSplat(encoder, {
              ...cam,
              sampleWeight: s.view.raymarch.sampleWeight,
              intensity: s.view.agents.intensity,
              pointSizePx: s.view.agents.pointSizePx,
            }),
          pathTracer: () => {
            // Reset on entering the path tracer (the subscriber nulls the key on a
            // renderer change), on camera move or on a pathTracer param change (divisor
            // included, sampleCap excluded — volpathKeyFor.ts); an explicit
            // reset/clear-trace calls graph.resetVolpath() directly (watchSimCommandsSaga).
            // Deliberately NOT keyed on sim.stepCount: an earlier version wiped the
            // accumulator every 16 steps, visible as never converging — the field drifts
            // slowly enough to ride across steps, and a box change that invalidates the
            // grid reaches here via a harness rebuild instead (epoch reset, below). Also
            // NOT keyed on the effective divisor: VolpathPass's own accumulator already
            // resizes/self-resets on that.
            const volpathKey = JSON.stringify(volpathKeyFor(cam, s.view.pathTracer));
            if (volpathKey !== lastVolpathKey) {
              graph.resetVolpath();
              volpathSampleCount = 0;
            }
            lastVolpathKey = volpathKey;
            const divisor = effectiveVolpathDivisor(s.view.pathTracer.divisor, sinceInteractionMs);
            graph.drawVolpath(encoder, cam, s.view.pathTracer, divisor);
            volpathSampleCount += 1;
          },
        };
        drawRenderer[s.view.renderer]();
        if (s.view.showGalaxies) graph.drawGalaxyOverlay(encoder, cam, s.view.galaxies);
      }
      // The pending box leads the debounced harness rebuild by up to REBUILD_DEBOUNCE_MS —
      // that lead is the point, live tuning ahead of the rebuild landing. Drawn last, over
      // the galaxy dots.
      // A drag in progress keeps the wireframe up after the preview timer lapses;
      // `isWireframeVisible` ORs it with the pointer and the flash.
      if (input.isWireframeVisible(now)) {
        // No harness (empty scene): the pending box IS the built box — the gizmo
        // manipulates a selection that nothing has been built against yet.
        const pendingBox = deriveGridBox(s.grid);
        graph.drawBoxPreview(
          encoder,
          cam,
          h ? h.box : pendingBox,
          pendingBox,
          input.getHoverHandle(),
          input.getDragHandleId(),
        );
      }
      graph.tonemap(encoder, gpu.context.getCurrentTexture().createView(), EXPOSURE, CONTRAST);
      gpu.device.queue.submit([encoder.finish()]);
    };

    registerSagaContext({ canvas, resources });
    rafHandle = requestAnimationFrame(frame);

    const unsubscribe = store.subscribe(() => {
      if (disposed) return;
      const s = store.getState();

      // A rebuild (or teardown) landed since this subscriber last checked — reseed
      // per-scene bookkeeping BEFORE the checks below run (mirrors the old ordering:
      // a token bumped while no harness existed must not fire against its replacement).
      if (resources.epoch !== lastSeenEpoch) {
        lastSeenEpoch = resources.epoch;
        lastFrameTime = -1;
        fpsEma = 0;
        lastFpsPushTime = 0;
        lastPushedFps = 0;
        dirty = true;
        lastVolpathKey = null;
        lastInteractionMs = performance.now();
      }

      // Task FLE: one check feeds both render-on-demand's dirty flag AND the
      // interaction-priority boost trigger — the fps-only write is excluded inside
      // storeWriteIsDirty itself, not here, so both stay a single call.
      if (s.view.renderer !== lastDirtyCheckState.view.renderer) lastVolpathKey = null;
      if (storeWriteIsDirty(lastDirtyCheckState, s)) {
        dirty = true;
        lastInteractionMs = performance.now();
      }
      lastDirtyCheckState = s;
    });

    // Orbit input → view slice camera (a gizmo handle hit short-circuits it into a
    // drag instead) — DOM attach/detach, the gesture recognizer, hover/pick state,
    // pointer-inside tracking and drag mechanics all live in createViewportInput
    // (task input-port); this component only supplies the F1.7 preview-flash term
    // (`boxPreviewUntil`) it can't see — F1.8 keeps that term visible regardless of
    // pointer position, unlike the module's own pointer-over-canvas term.
    const input = createViewportInput({
      canvas,
      store,
      isFlashVisible: (now) => now < boxPreviewUntil,
      markDirty: () => {
        dirty = true;
      },
    });

    return () => {
      disposed = true;
      if (rafHandle) cancelAnimationFrame(rafHandle);
      unsubscribe();
      disposeScene(resources);
      input.destroy();
    };
  }, [store, registerSagaContext]);

  return <canvas ref={canvasRef} style={CANVAS_STYLE} />;
}

export default Viewport;
