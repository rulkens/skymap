import type { EngineCallbacks } from '../../@types/engine/EngineCallbacks';
import type { EngineHandle } from '../../@types/engine/EngineHandle';
import type { EngineComposition } from '../../@types/engine/EngineComposition';
import type { Layer } from '../../@types/engine/layer/Layer';
import type { EngineState } from '../../@types/engine/state/EngineState';
import type { EngineGpuHandles } from '../../@types/engine/handles/EngineGpuHandles';
import { sampledTracksAssetRow } from '../bodies/sampledTracksAssetRow';
import { envBrdfAssetRow } from './wiring/envBrdfAssetRow';
import { fontAtlasesAssetRow } from './wiring/fontAtlasesAssetRow';
import type { RootState } from '../../store/types';

import { seedCameraRuntime } from './camera/seedCameraRuntime';
import { NEAR_CLIP_MPC, FAR_CLIP_MPC } from './camera/framing/cameraFraming';
import { liveUpBasisQuat } from './camera/orientation/liveUpBasisQuat';
import { isSceneSettled } from './helpers/isSceneSettled';
import { viewUnsettledReasons } from './helpers/viewUnsettledReasons';
import type { CubemapCaptureRuntimes } from '../../@types/engine/state/CubemapCaptureRuntimes';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../compositions/appCubemapCaptures';
import { ORIENTATION_FRAMES } from '../../data/orientation/orientationFrames';
import { createRenderScheduler } from './subsystems/renderScheduler';
import { createFadeRegistry } from '../animation/fadeRegistry';
import { createLabelDirectorState } from './labels/createLabelDirectorState';
import { LABEL_DIRECTORS } from '../../data/labels/labelDirectors';
import { createRecedingFocusSubsystem } from './subsystems/recedingFocusSubsystem';
import { createClipPlayer } from './subsystems/clipPlayer';
import { syncVisibilityTargets } from './wiring/syncVisibilityTargets';
import { visibilityTargetTable } from './wiring/visibilityTargetTable';
import { createClipPathInspector } from './subsystems/clipPathInspector';
import { datumOnlyTerrainHeight } from '../../utils/camera/terrain/datumOnlyTerrainHeight';
import { createMeshShadowLedger } from '../../utils/meshBodies/createMeshShadowLedger';
import { noTerrainHorizon } from '../../utils/camera/terrain/noTerrainHorizon';
import { FRAME_ORDER } from './frame/frameOrder';
import { FRAME_ORDER_PASS_NAMES } from './frame/frameOrderPassNames';
import { computeTimingSlotName } from './frame/timing/computeTimingSlotName';
import { captureTimingSlotName } from './frame/timing/captureTimingSlotName';
import type { CubemapCaptureKey } from '../../@types/rendering/CubemapCaptureKey';
import { liveWorldPose } from './helpers/liveWorldPose';
import { liveClipStartPose } from './helpers/liveClipStartPose';
import { waitUntilSettled } from './helpers/waitUntilSettled';
import { deriveBodyStates } from './frame/deriveBodyStates';
import { cameraDebugSnapshotOf } from './camera/debug/cameraDebugSnapshotOf';
import { readOrientDeltas } from './camera/orientation/orientDeltas';
import { deriveSimDays } from '../../utils/time/deriveSimDays';
import { selectTimeState } from '../../state/time/selectors';
import { selectDesiredSwapFormat } from '../../state/engine/selectors';
import { engineStatusChanged } from '../../state/engine/engineSlice';
import type { AssetSlot } from '../../../packages/shared/src/@types/loading/AssetSlot';

import { runBootstrapPhases } from './phases/bootstrap';
import type { BootstrapDeps } from '../../@types/engine/BootstrapDeps';
import { createDisabledGpuTimingService } from '../gpu/timing/gpuTimingService';
import { destroyGpuHandles } from './gpuHandles/destroyGpuHandles';
import { GPU_HANDLE_ROWS } from './gpuHandles/gpuHandleRegistry';
import { updateFrameStats, IDLE_GAP_MS } from '../../utils/perf/updateFrameStats';
import { PriorityQueue } from '../../utils/concurrency/priorityQueue';
import { ASSET_QUEUE_CONCURRENCY } from '../../utils/concurrency/assetQueueConcurrency';
import type { FrameStats } from '../../@types/engine/FrameStats';
import { EMPTY_GPU_MEMORY_SNAPSHOT } from '../gpu/memory/trackGpuMemory';
import { makeReconcileEffects } from './wiring/makeReconcileEffects';
import { assetPriorityBySlotName } from './wiring/assetPriorityBySlotName';
import { createPlayClip } from './animation/playClip';
import { createClipPathInspectSeam } from './animation/computeClipPath';
import { composeSelectionRows } from './selection/composeSelectionRows';
import { hasUrlGate } from '../../../packages/shared/src/utils/url/hasUrlGate';

/**
 * Engine — the imperative WebGPU core. It owns the device and the camera, reads
 * input from the `input` slice, and knows nothing about React: every observable piece of state
 * (lifecycle, scale, counts, load progress, selection) is dispatched straight to the
 * Redux store, and `EngineCallbacks` carries only the injected `store` +
 * `setSagaContext` — no event-callback clusters. Leaf helpers and cohesive
 * subsystems live in sibling modules; the async bootstrap runs as the `phases/`
 * sequence. The public handle and the `frameRef` / `handleRef`
 * boxes stay inline because those phases write them through the `{current}` pattern.
 *
 * Start the WebGPU engine on `canvas`. Returns a handle synchronously; async setup
 * (GPU init, data loading) progresses in the background and reaches the UI through
 * `engineStatusChanged` dispatches — including failures, so this never throws.
 */

export function createEngine(
  canvas: HTMLCanvasElement,
  cb: EngineCallbacks,
  composition: EngineComposition<readonly Layer<string, unknown>[]>,
): EngineHandle {
  // The scheduler needs `onFrame` now but the real body lands at `startLoop`; it
  // calls through `frameRef`. A ref, not a `let`: the phases are sibling modules.
  const frameRef: { current: () => void } = {
    current: () => {
      /* stub until startLoop assigns the real body */
    },
  };

  // Unlike the GPU timing service this needs no `?gpuTimings` gate and no device,
  // so the DebugPanel always has an fps line. `lastStartMs === 0` doubles as the
  // "no frame has run yet" sentinel that seeds the first interval to 0. `threw`
  // keeps `settled()` pending: a throwing frame draws nothing, so a shot would be blank.
  const frameStats = { fps: 0, cpuMs: 0, lastStartMs: 0, threw: false };

  // Before `state`: the root read goes through it. Its hooks reach `state` and `selection`
  // lazily, from `tick`, never at construction.
  const clipPlayer = createClipPlayer({
    store: cb.store,
    getCameraRuntime: () => state.cameraRuntime,
    // At the last drawn sim instant, never a wall-clock read (the recorder steps the clock).
    extractFocusRow: (ref) => {
      const row = selection.extractRow(ref, state.cameraRuntime.outputs.simDays);
      const encoded = ref && row ? selection.focusIdOf(ref) : null;
      return { row, id: ref && encoded ? { id: encoded, ref } : null };
    },
    syncVisibility: (settings, overMs) =>
      syncVisibilityTargets(
        {
          settings,
          subsystems: state.subsystems,
          visibilityEntries: state.visibilityEntries,
          visibilityGates: state.visibilityGates,
        },
        overMs,
      ),
    visibilityTargets: (settings) => visibilityTargetTable(state, settings),
    getFades: () => state.subsystems.fades,
  });

  // The engine's only read of the root (enforced by `engineRootRead.test.ts`): intent with a
  // playing clip's scene folded in, so the overlay reaches every engine reader at once.
  const readRoot = (): RootState => clipPlayer.view(cb.store.getState());

  // Seeded with placeholders; wireInput re-seeds once the initial OrbitCamera
  // exists. The register seeds from the camera slice's initial `base` — the
  // single home for the pre-bootstrap placeholder pose, arm tag included.
  const cameraRuntime = seedCameraRuntime({
    state: readRoot(),
    projection: { fovYRad: 0, aspect: 1, near: NEAR_CLIP_MPC, far: FAR_CLIP_MPC },
  });

  // One bake-bookkeeping entry per capture row, seeded per kind; that kind's
  // scheduler is the sole writer thereafter. A sky row starts at Infinity, not
  // 0: far outside every band pre-boot, so a row's hysteresis margin can't
  // mistake "never measured" for "just closed".
  const cubemapCaptures = Object.fromEntries(
    Object.entries(APP_CUBEMAP_CAPTURE_REGISTRY).map(([key, row]) => [
      key,
      row.kind === 'sky'
        ? {
            lastBandActive: false,
            lastAnchorDistanceMpc: Number.POSITIVE_INFINITY,
            bakedSettings: null,
            bakedContentVersion: null,
            lastBakeAtMs: null,
          }
        : {
            subject: null,
            refreshedAtMs: new Map<string, number>(),
            due: false,
            refreshOwedInMs: null,
          },
    ]),
  ) as CubemapCaptureRuntimes;

  const gpu: EngineGpuHandles = {
    // Null until the async bootstrap constructs each; released in `destroy()`. See
    // `@types/EngineGpuHandles.d.ts` for the lifecycle.
    pickProgram: null,
    focusUniform: null,
    renderTargets: null,
    compositorTonemap: null,
    compositorFilm: null,
    compositorOver: null,
    compositorCopy: null,
    memory: null,
    // Read by buildSwapRenderers to rebuild the swap-format renderers on a later
    // format change without re-threading bootstrap deps.
    uiCtx: null,
    labelRendererCosmo: null,
    labelRendererNear: null,
    labelPickRendererCosmo: null,
    labelPickRendererNear: null,
    debugLineRenderer: null,
    letterboxRenderer: null,
    selectionRingRenderer: null,
    label3DRenderer: null,
    // Every bloom content layer's enable gate is exactly `bloomPyramid !== null`,
    // so a null handle silently drops the whole bloom sub-program.
    bloomPyramid: null,
    bloomFilm: null,
    pickDebugOverlay: null,
    // Lit triangle-mesh bodies attached to a host body's slab;
    // the Layers' mesh slots reach it through `LayerCoreDeps.meshBodies`.
    meshBodyRenderer: null,
    cubeFaceBlitRenderer: null,
    domeResampleRenderer: null,
    occlusionMaskRenderer: null,
    bodyPickRenderer: null,
    orbitTrailRenderer: null,
    orbitTrailImpostorRenderer: null,
    sampledTrailRenderer: null,
    // The one exception to the null rule: always non-null, a no-op stub until
    // initGpu swaps in the device-aware service. Consumers gate on `.enabled`.
    timingService: createDisabledGpuTimingService(),
  };

  const state: EngineState = {
    // These getters delegate straight to the root: sagas and sub-handle
    // setters own the writes, per-frame readers reach the authoritative object
    // here, and there is no engine-side mirror to drift.
    get settings() {
      return readRoot().settings;
    },
    get desiredSwapFormat() {
      return selectDesiredSwapFormat(readRoot());
    },
    get tier() {
      return readRoot().tier;
    },
    get selection() {
      return readRoot().selection;
    },
    get selectionRows() {
      return readRoot().selectionRows;
    },
    get ui() {
      return readRoot().ui;
    },
    picking: {
      // Pick-throttle state only; hover/select live on the Redux `selection` slice.
      pickInFlight: false,
    },
    gpu,
    assets: {
      fontAtlases: fontAtlasesAssetRow(),
      envBrdf: envBrdfAssetRow(gpu),
      sampledTracks: sampledTracksAssetRow(gpu),
    },
    subsystems: {
      labelDirectors: LABEL_DIRECTORS.map(createLabelDirectorState),
      label3DGlyphs: { count: 0 },

      recedingFocus: createRecedingFocusSubsystem({
        requestRender: () => state.subsystems.scheduler.requestRender(),
      }),

      clipPlayer,

      clipPathInspector: createClipPathInspector(),

      // Eager, not a deferred shim: a shim captured by reference would break hover-pick
      // on the first frames. `onFrame` is the single per-frame chokepoint, so frame-stats
      // timing wraps this one site.
      scheduler: createRenderScheduler({
        onFrame: () => {
          const start = performance.now();
          const intervalMs = frameStats.lastStartMs === 0 ? 0 : start - frameStats.lastStartMs;
          frameStats.lastStartMs = start;
          frameStats.threw = true;
          frameRef.current();
          frameStats.threw = false;
          const next = updateFrameStats(frameStats, {
            intervalMs,
            cpuMs: performance.now() - start,
          });
          frameStats.fps = next.fps;
          frameStats.cpuMs = next.cpuMs;
        },
      }),

      fades: createFadeRegistry({
        requestRender: () => state.subsystems.scheduler.requestRender(),
      }),

      // Bounds concurrent boot fetches — see `ASSET_QUEUE_CONCURRENCY` for why 2,
      // not the thumbnail queue's `MAX_CONCURRENT_FETCHES`.
      assetQueue: new PriorityQueue<void>(ASSET_QUEUE_CONCURRENCY),

      pickDriver: null,
      resizeWake: null,
      loadProgress: null,
    },
    booted: false,
    fadesAnimating: false,
    layersLoading: false,
    pipelinesPending: false,
    drawPxPerRad: 0,
    cameraRuntime,
    cubemapCaptures,
    contentVersion: 0,
    // `renderFrame`/`runFrame` look this up via VIEW_RIGS. The only URL read for
    // the rig — see the `canvas.dataset.viewRig` stamp below, its sole consumer.
    viewRig: hasUrlGate('dome') ? 'dome' : 'mono',
    frameIndex: 0,
    perViewPlanMemory: new Map(),
    previousViews: new Map(),
    // Both empty until `createLayers` runs. `selectionKindRows` is not `selectionRows`:
    // that getter, above, is the unrelated saga display cache.
    layers: [],
    layerSagaTasks: [],
    selectionKindRows: [],
    pickCodes: null,
    // Static per Layer; the `renderTargets` row reads it and constructs BEFORE `createLayers`.
    layerTargets: composition.layers.map((layer) => layer.targets ?? []),
    // Empty until `createLayers` composes core's rows with every Layer's.
    passes: [],
    computes: [],
    planners: [],
    assetRows: [],
    slotsByKey: new Map(),
    slabRows: [],
    visibilityEntries: [],
    visibilityGates: new Map(),
    label3DProducers: [],
    orbitTrailGroups: [],
    sampledTrailGroups: [],
    terrainHeightAt: datumOnlyTerrainHeight,
    terrainHorizonAt: noTerrainHorizon,
    meshShadows: createMeshShadowLedger(),
  };

  // React doesn't own this attribute, so it survives re-renders; `global.css`'s
  // `#c[data-view-rig='dome']` rule reads it to square the canvas, and the body
  // Layer's `terrainPickCursor` reads it to skip a rig with no single cursor ray.
  canvas.dataset.viewRig = state.viewRig;

  // One instance feeds both the dev panel and the load-progress emitter, so the
  // loading bar and the panel agree on what is in flight.
  const allSlots = new Map<string, AssetSlot<unknown, unknown>>();

  cb.store.dispatch(engineStatusChanged({ kind: 'initializing' }));

  // Null here — the handle is declared after the IIFE below. `wireInput` reads it
  // lazily, so it is non-null by the time a user can physically double-click.
  const handleRef: { current: EngineHandle | null } = { current: null };

  // Every runner below is registered in ONE `setSagaContext` call before the async
  // GPU bootstrap finishes, which is safe only because each closure dereferences
  // its engine resources lazily, at call time.

  // Every selection kind is a Layer's: `state.selectionKindRows` starts empty and
  // createLayers fills it once, in tuple order. `selection` reads it lazily (never
  // rebuilds a list). Before createLayers a focus id answers absent and its request
  // retires; the home ref waits on the engineStatusChanged pulse (watchSelectionRowsSaga's gap-fill).
  const selection = composeSelectionRows(
    () => state.selectionKindRows,
    () => state.settings.picking.off,
  );
  const bootstrapDeps: BootstrapDeps = {
    canvas,
    cb,
    readRoot,
    composition,
    frameRef,
    handleRef,
    allSlots,
    selection,
  };

  // The single clip-run seam the saga context exposes.
  const playClip = createPlayClip({
    store: cb.store,
    clipPlayer: state.subsystems.clipPlayer,
    getLivePose: () => liveClipStartPose(state),
  });

  // `sampleCount` must cover the WAYPOINT-DENSEST clip: ~200 waypoints at 384 samples
  // is ~1.9 per leg, drawing raw CHORDS that hide the spline. 4000 is ~20 per leg and
  // fits debugLineRenderer's maxLines (2·(n−1) + 9 gizmo = 8007 against 8192).
  const clipPathInspect = createClipPathInspectSeam({
    inspector: state.subsystems.clipPathInspector,
    getLivePose: () => liveWorldPose(state),
    sampleCount: 4000,
  });

  cb.setSagaContext({
    nextFrame: () => state.subsystems.scheduler.nextFrame(),
    reconcile: makeReconcileEffects(state, canvas, selection),
    selection,
    // The up-basis quaternion is resolved THIS frame, so a mid-slerp re-switch
    // captures the live pole rather than snapping to the committed frame. Null
    // pre-bootstrap and post-destroy, so a saga no-ops rather than seeding stale.
    cameraRuntime: () =>
      state.booted
        ? {
            from: liveWorldPose(state),
            fovYRad: state.cameraRuntime.outputs.projection.fovYRad,
            aspect: state.cameraRuntime.outputs.projection.aspect,
            upBasisQuat: liveUpBasisQuat(state.cameraRuntime),
            clipAt: clipPlayer.clipAt(),
          }
        : null,
    sceneSettled: () => isSceneSettled(state),
    playClip,
    clipPathInspect,
    home: composition.home,
  });

  // `void`: nothing awaits engine construction, and the catch routes failures to
  // the status callback rather than an unhandled rejection.
  void (async () => {
    try {
      await runBootstrapPhases(state, bootstrapDeps);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      cb.store.dispatch(engineStatusChanged({ kind: 'error', message }));
      console.error('Engine startup failed:', err);
    }
  })();

  function destroy(): void {
    // Order matters for the first two groups only: the render loop stops before anything
    // it touches is torn down, and DOM listeners detach before their subsystems. Layers
    // go before core, in reverse tuple order: a captured core object (e.g. `focusUniform`)
    // must outlive the Layer's `destroy`.
    state.subsystems.scheduler.destroy();
    state.subsystems.assetQueue.destroy();

    state.subsystems.resizeWake?.destroy();
    state.subsystems.resizeWake = null;
    // Undefined only if the GPU IIFE errored before registering the HDR-capability
    // matchMedia listener — `phaseLocals` is assigned immediately after it.
    bootstrapDeps.phaseLocals?.unwatchHdrCapability();

    // Cancelled before a Layer's own `destroy` runs: a still-live saga could
    // otherwise dispatch into a half-destroyed Layer (see `RunSaga`'s doc comment).
    for (const task of state.layerSagaTasks) task.cancel();
    state.layerSagaTasks = [];
    for (const instance of state.layers.slice().reverse()) instance.destroy();
    state.layers = [];

    state.subsystems.recedingFocus.destroy();
    state.subsystems.pickDriver?.destroy();
    state.subsystems.pickDriver = null;
    state.subsystems.loadProgress?.destroy();
    state.subsystems.loadProgress = null;

    // WebGPU buffers/textures don't release via JS GC, so destroy() is mandatory.
    // The walk is REVERSED because registry declaration order is construction order
    // — so `focusUniform` is destroyed last, after the pick renderer that captured
    // its bind group at construction.
    destroyGpuHandles(GPU_HANDLE_ROWS, state);
    state.gpu.uiCtx = null;
    state.gpu.memory = null;
    state.gpu.timingService.destroy();
    state.gpu.timingService = createDisabledGpuTimingService();

    state.booted = false;
  }

  const unsettled = (): string[] => [
    ...(frameStats.threw ? ['last frame threw'] : []),
    ...viewUnsettledReasons(state, readRoot().camera.intent),
  ];

  // The engine's only public surface: imperative operations only — store writes go
  // direct to the store.
  const handle: EngineHandle = {
    nextFrame: () => state.subsystems.scheduler.nextFrame(),
    settled: () =>
      waitUntilSettled(
        () => state.subsystems.scheduler.nextFrame(),
        () => unsettled().length > 0,
      ),
    debug: {
      // The Map the bootstrap populates, so the dev panel sees slots as they appear.
      assetSlots: allSlots,
      // A getter, not a copied reference: initGpu assigns `state.gpu.timingService`
      // AFTER this literal is built, so a copy would be null forever.
      get timingService() {
        return state.gpu.timingService;
      },
      requestRender: () => state.subsystems.scheduler.requestRender(),
      unsettled,
      // `idle` is derived, not stored, from the wall-clock gap since the last frame,
      // so a sleeping render-on-demand loop reads "idle" rather than a stale fps.
      frameStats: (): FrameStats => ({
        fps: Math.round(frameStats.fps),
        cpuMs: frameStats.cpuMs,
        idle:
          frameStats.lastStartMs === 0 || performance.now() - frameStats.lastStartMs > IDLE_GAP_MS,
      }),
      // Prelude compute steps and captures first: GPU work no render toggle could reach.
      passOverrides: {
        allNames: [
          ...FRAME_ORDER.filter((step) => step.kind === 'compute').map((step) =>
            computeTimingSlotName(step.name, 'canvas'),
          ),
          ...(Object.keys(APP_CUBEMAP_CAPTURE_REGISTRY) as CubemapCaptureKey[]).map(
            captureTimingSlotName,
          ),
          ...FRAME_ORDER_PASS_NAMES,
        ],
      },
      // Re-derived per call, not snapshotted: the slots this joins against are
      // minted by the async bootstrap.
      assetPriorities: () => assetPriorityBySlotName(state),
      gpuMemory: () => state.gpu.memory?.() ?? EMPTY_GPU_MEMORY_SNAPSHOT,
      // An off-frame read that never writes camera state, so it goes through
      // `liveWorldPose` + `deriveBodyStates` at `outputs.simDays`. `liveSimDays`
      // alone resolves fresh — it is what the epoch-mismatch check compares against.
      cameraDebug: () => {
        const rootState = readRoot();
        const time = selectTimeState(rootState);
        const { register, gesture, tilt, outputs } = state.cameraRuntime;
        const bodyStates = deriveBodyStates(outputs.simDays);
        return cameraDebugSnapshotOf({
          storedFrame: rootState.camera.intent.base.frame,
          renderedPose: outputs.displayed,
          worldPose: liveWorldPose(state),
          poseBasis: ORIENTATION_FRAMES[state.settings.orientation],
          upBasis: outputs.upBasis,
          orientationFrame: state.settings.orientation,
          bodyStates,
          lastRenderedSimDays: outputs.simDays,
          liveSimDays: deriveSimDays(time, performance.now()),
          time,
          activeDriverId: register.winner,
          // Only the body arm's memory is a surface gesture.
          gesture:
            gesture.value !== null && 'gesture' in gesture.value ? gesture.value.gesture : null,
          rememberedTiltRad: tilt.rememberedTiltRad,
          tuning: rootState.camera.intent.tuning,
          deltas: readOrientDeltas(),
          terrainHeightAt: state.terrainHeightAt,
        });
      },
    },

    destroy,
  };

  handleRef.current = handle;

  return handle;
}
