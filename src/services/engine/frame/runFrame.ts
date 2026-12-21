/**
 * runFrame — the per-frame body of the render loop; `engine.ts` constructs the
 * deps (`RunFrameDeps`), this module consumes them. The clip tick is the FIRST
 * statement by contract. Then: the sim instant and body snapshot →
 * `stepCameraRuntime` (the camera as one pure step over the frame's ONE store
 * snapshot) → THE one `state.cameraRuntime` assignment → the step's actions,
 * in order → the frame context, the planners, the GPU dispatch and the
 * keep-ticking vote. Non-camera store facts go through `FRAME_READOUT_ROWS`.
 */

import type { EngineState } from '../../../@types/engine/state/EngineState';
import type { RunFrameDeps } from '../../../@types/engine/frame/RunFrameDeps';
import type { Vec2 } from '../../../../packages/shared/src/@types/math/Vec2';
import type { FrameReadoutCtx } from '../../../@types/engine/frame/FrameReadoutCtx';

import { orientDeltasWatched, recordOrientDeltas } from '../camera/orientation/orientDeltas';
import { stepCameraRuntime } from '../camera/stepCameraRuntime';
import { cameraDofAnglesOf } from '../camera/debug/cameraDofAnglesOf';
import { mainViewSpec } from '../../../utils/camera/viewRig/mainViewSpec';
import { ORIENTATION_FRAMES } from '../../../data/orientation/orientationFrames';
import { resizeCanvasToDisplay } from '../../../../packages/shared/src/services/gpu/device';
import { canvasDpr } from '../../../utils/browser/canvasDpr';
import { compilesInFlight } from '../../../../packages/shared/src/services/gpu/pipelines/compilesInFlight';
import { shouldKeepTicking } from '../helpers/shouldKeepTicking';
import { runLabel3DProducers } from './runLabel3DProducers';
import { runLabelDirector } from './runLabelDirector';
import { COSMO, NEAR0 } from './slabs';
import { deriveFrameContext } from './frameContext';
import { deriveView } from './deriveView';
import { stillAnchorOf } from '../../../utils/frame/stillAnchorOf';
import { frameContextInputOf } from './frameContextInputOf';
import { frameBodyStates } from './frameBodyStates';
import { renderFrame } from './renderFrame';
import { VIEW_RIGS } from '../../../data/rendering/viewRigs';
import { drawPickDebugOverlay } from './drawPickDebugOverlay';
import { FRAME_READOUT_ROWS } from './readouts/frameReadoutRows';
import { reevaluateDemand } from '../wiring/reevaluateDemand';
import { deriveSimDays } from '../../../utils/time/deriveSimDays';
import { selectTimeState, selectIsLiveTicking } from '../../../state/time/selectors';
import { cpuSpans } from '../../../utils/perf/cpuSpans';
import { encodeSelectionPick } from '../../../utils/selection/encodeSelectionPick';
import { pendingToInputSteps } from '../../../utils/input/pendingToInputSteps';
import { selectPendingInput } from '../../../state/input/selectors';
import { selectViewCoverPx } from '../../../state/viewCover/selectors';
import { NO_INSETS_PX } from '../../../data/layout/noInsetsPx';
import { inputConsumed } from '../../../state/input/inputSlice';
import { hostOf } from '../camera/arms/hostOf';
import { selectionKindShown } from '../presentation/selectionKindShown';
import { isRecedingFocusRow } from '../../../utils/selection/isRecedingFocusRow';

/**
 * Idle-tick cadence for a LIVE sim clock, ms. At the 127 km tile standoff the
 * viewport spans ~147 km, so a 3 s tick is a visible ~8 px terminator jump on a
 * 900 px canvas; 500 ms holds it under 1.5 px. One-shot `requestIdleFrame`, not
 * `setInterval`, which double-schedules against real wakes.
 */
const LIVE_IDLE_TICK_MS = 500;

/** `nowMs` is `performance.now()`-shaped, passed in so tests drive the timing. */
export function runFrame(state: EngineState, deps: RunFrameDeps, nowMs: number): void {
  // First statement, by contract: cues fired here are in the store before this frame
  // derives demand or the pose, and a cue's frameTween is seen by this frame's basis.
  const { clipEpoch } = state.subsystems.clipPlayer.tick(state.cameraRuntime.epochs.clip, nowMs);

  reevaluateDemand(state);

  // `reconcile` runs unconditionally and reallocates only rows whose pixel size moved;
  // `renderTargets` is null until initGpu. The step is handed the aspect it produced.
  resizeCanvasToDisplay(deps.canvas);
  state.gpu.renderTargets?.reconcile(state, {
    width: deps.canvas.width,
    height: deps.canvas.height,
  });

  // The frame's ONE store snapshot. The camera step runs before `deriveFrameContext`
  // so a camera-only-ready frame still makes progress before the missing-GPU return.
  const stored = deps.readRoot();
  const canvasPx: Vec2 = [deps.canvas.clientWidth || 1, deps.canvas.clientHeight || 1];
  const pending = selectPendingInput(stored);
  const steps = pendingToInputSteps(pending, canvasPx);

  // Derived BEFORE the step: the follow driver aims at where the body is this frame. The
  // ONE placement of the moving selection; the frame context takes this same Map.
  const simDays = deriveSimDays(selectTimeState(stored), nowMs);
  const bodyStates = frameBodyStates(stored, state.selectionKindRows, simDays);

  const {
    next,
    actions,
    requestRender,
    world: worldPose,
    rootState,
  } = stepCameraRuntime(state.cameraRuntime, {
    nowMs,
    simDays,
    rootState: stored,
    canvasPx,
    // Only the mono rig's one view is the canvas the covers sit over.
    coverPx: state.viewRig === 'mono' ? selectViewCoverPx(stored) : NO_INSETS_PX,
    aspect: deps.canvas.width / deps.canvas.height,
    steps,
    bodies: bodyStates,
    terrainHeightAt: state.terrainHeightAt,
    clipEpoch,
    schemes: deps.controlSchemes,
  });
  // The runtime is installed BEFORE any action reaches the store (ruled): a
  // listener fired by a commit sees this frame's register, not last frame's.
  state.cameraRuntime = next;
  for (const action of actions) deps.cb.store.dispatch(action);
  // Same task as the read above, so no source dispatch can land in between.
  if (pending.length > 0) deps.cb.store.dispatch(inputConsumed());
  if (requestRender) state.subsystems.scheduler.requestRender();

  const upBasis = next.outputs.upBasis;
  const poseBasis = ORIENTATION_FRAMES[stored.settings.orientation];

  // The debug panel's Δ/peak columns at FRAME rate: its 4 Hz poll averages ~15 frames,
  // which lets a per-frame decay pass for a per-notch one. Gated on the panel being
  // mounted: the derivation walks the body roster.
  if (orientDeltasWatched()) {
    recordOrientDeltas(
      cameraDofAnglesOf({
        storedFrame: rootState.camera.intent.base.frame,
        worldPose,
        poseBasis,
        upBasis,
        bodyStates,
        rememberedTiltRad: next.tilt.rememberedTiltRad,
        tuning: rootState.camera.intent.tuning,
      }),
    );
  }

  // Shared with `pickFrameContext`; only the time, the bases and the body snapshot vary
  // between callers. Safe here because `state.cameraRuntime = next` above already
  // made `state`'s runtime THIS frame's.
  const { input, cam } = frameContextInputOf(state, {
    worldPose,
    nowMs,
    poseBasis,
    upBasis,
    simDays,
    bodyStates,
  });

  // Minted here so `renderFrame` gets the SAME mutable `Set`; passes see only the
  // `ReadonlySet` on `snapshot.renderedTargets`.
  const renderedTargets = new Set<string>();
  // The 'not ready' branch is the window before cam + GPU handles populate.
  const snapshot = deriveFrameContext(state, input, renderedTargets);
  // Ahead of the ready return: each row gates on `booted`/`isReady` itself.
  const frame: FrameReadoutCtx = {
    nowMs,
    booted: state.booted,
    isReady: snapshot.isReady,
    canvasCssPx: { width: deps.canvas.clientWidth, height: deps.canvas.clientHeight },
    camPosMpc: cam.position,
    fovYRad: cam.fovYRad,
    frustum: next.outputs.frustum,
    framed: next.register.pose,
    host: hostOf(next.register.pose.frame, {
      bodies: bodyStates,
      poseBasis,
      upBasis,
      terrainHeightAt: state.terrainHeightAt,
    }),
    altitudeMpc: input.altitudeMpc,
    focusRow: state.selectionRows.focus,
    bodyStates,
    stored,
  };
  for (const row of FRAME_READOUT_ROWS) row.publish(frame, deps.cb.store.dispatch);
  if (!snapshot.isReady) {
    // Bootstrap populates the handles without waking any channel: keep polling.
    state.subsystems.scheduler.requestRender();
    return;
  }

  // The frame's views, once (mono is `[canvas]`). `deriveView` reads no stamp, so it can
  // run ahead of focus/plans, and must run ahead of every planner row so each can walk
  // every view's frustum.
  const canvasSpec = mainViewSpec(
    { width: deps.canvas.width, height: deps.canvas.height },
    state.cameraRuntime.outputs.frustum,
    canvasDpr(deps.canvas),
  );
  const canvas = deriveView(snapshot, cam, canvasSpec, state.previousViews.get(canvasSpec.id));
  // The rig hands back specs; deriving views HERE, off the one shared `snapshot`,
  // makes the shared-snapshot invariant structural.
  const viewSpecs = VIEW_RIGS[state.viewRig].views(canvas, state);
  const views =
    viewSpecs === null || viewSpecs.length === 0
      ? [canvas]
      : viewSpecs.map((spec) => deriveView(snapshot, cam, spec, state.previousViews.get(spec.id)));
  // `vp` is minted fresh per derivation (`computeViewProj`), so holding it needs no copy.
  state.previousViews = new Map(
    [canvas, ...views].map((view) => [
      view.id,
      stillAnchorOf(state.previousViews.get(view.id), view),
    ]),
  );
  // View ids exist only now, after `reconcile`: retained rows keep a texture per view id.
  snapshot.renderTargets.reconcileViews(
    state,
    views.map((view) => view.id),
  );
  // Next pass's size gates measure against this frame's views.
  state.drawPxPerRad = views.reduce((max, view) => Math.max(max, view.drawPxPerRad), 0);

  // `produceFocus(nowMs)` TICKS the focus fade, so it runs EXACTLY ONCE
  // per frame, before every consumer of the blend (label director, markers,
  // render settings); all of them read the captured value, never a fresh call.
  const focusRow = state.selectionRows.focus;
  state.subsystems.recedingFocus.update(
    state.selection.focus,
    isRecedingFocusRow(focusRow) ? focusRow : null,
    nowMs,
  );
  // A focus recedes the scene only while its subject's kind is shown, measured at the frame camera.
  const focus = state.subsystems.recedingFocus.produceFocus(nowMs, (ref) =>
    selectionKindShown(state, canvas, ref.type),
  );
  snapshot.focus = focus.uniforms;
  snapshot.focusBlend = focus.blend;
  snapshot.focusPickId = encodeSelectionPick(state.selectionKindRows, focus.ref);

  // Before the GPU dispatch (they upload the label buffers). Separate statements,
  // not `a() || b() || c()`: each call uploads as a side effect and `||`
  // short-circuits.
  const cosmoStartMs = cpuSpans.on ? performance.now() : 0;
  const cosmoLabelsAnimating = runLabelDirector(state, canvas, COSMO);
  if (cpuSpans.on) cpuSpans.add('labels:cosmo', cosmoStartMs);
  const nearStartMs = cpuSpans.on ? performance.now() : 0;
  const nearLabelsAnimating = runLabelDirector(state, canvas, NEAR0);
  if (cpuSpans.on) cpuSpans.add('labels:near0', nearStartMs);
  const label3DAnimating = runLabel3DProducers(state, canvas);
  const labelsAnimating = cosmoLabelsAnimating || nearLabelsAnimating || label3DAnimating;

  renderFrame({
    canvas,
    views,
    state,
    device: deps.device,
    context: deps.context,
    timingService: deps.timingService,
    renderedTargets,
  });

  // After the submit as a latency choice only; it owns its own encoder with
  // `loadOp: 'load'`. Hover and select picks run in `createPickDriver`.
  drawPickDebugOverlay(state, deps);

  // Render-on-demand. Tick the FadeRegistry BEFORE the predicate reads
  // isAnyAnimating: tick is the single resolution site for fadeTo promises, so
  // without it awaited fade-outs (catalog visibility, tier swaps) hang forever.
  state.subsystems.fades.tick(nowMs);
  state.fadesAnimating = state.subsystems.fades.isAnyAnimating(nowMs) || labelsAnimating;
  state.layersLoading = snapshot.plans.loading;
  state.pipelinesCompiling = compilesInFlight(deps.device) > 0;
  const keepTicking = shouldKeepTicking(
    state,
    rootState,
    nowMs,
    {
      labelsAnimating,
      probeDue: state.cubemapCaptures.probe.due,
      // Read AFTER `renderFrame`: every planner row ran inside it.
      layersAwake: snapshot.plans.awake || state.pipelinesCompiling,
    },
    deps.controlSchemes[next.scheme].drivers,
  );

  const probeOwedInMs = state.cubemapCaptures.probe.refreshOwedInMs;
  if (keepTicking) {
    state.subsystems.scheduler.requestRender();
  } else if (selectIsLiveTicking(rootState)) {
    // At rest with a live sim clock: a coarse heartbeat (see LIVE_IDLE_TICK_MS)
    // the scheduler ignores while a frame is already queued.
    state.subsystems.scheduler.requestIdleFrame(LIVE_IDLE_TICK_MS);
  } else if (probeOwedInMs !== null) {
    // At rest with a probe older than this frame: one wake when it falls due.
    state.subsystems.scheduler.requestIdleFrame(probeOwedInMs);
  }
}
