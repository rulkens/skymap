import type { SlabView } from '../../../../src/@types/engine/frame/SlabView';
import type { GalaxyEngineHandle } from '../../@types/engine/GalaxyEngineHandle';
import type { GalaxyEngineOptions } from '../../@types/engine/GalaxyEngineOptions';
import type { InstanceDraw } from '../../@types/engine/InstanceDraw';
import type { MilkyWayFadeReadout } from '../../@types/engine/MilkyWayFadeReadout';
import type { PassTiming } from '../../@types/engine/PassTiming';
import type { RenderSettings } from '../../@types/engine/RenderSettings';
import type { LodSettings } from '../../@types/engine/LodSettings';
import type { GalaxyIsmMap } from '../../../../src/@types/galaxy/GalaxyIsmMap';
import type { Vec2 } from '../../../../packages/shared/src/@types/math/Vec2';

import { createGpuTimingService } from '../../../../src/services/gpu/timing/gpuTimingService';
import { hasUrlGate } from '../../../../packages/shared/src/utils/url/hasUrlGate';

import { createFrameTimer } from './timing/createFrameTimer';
import { createReportThrottle } from './timing/createReportThrottle';
import { TIMING_SLOTS } from './timing/timingSlots';
import { createRafLoop } from './createRafLoop';
import { createFieldRig } from '../../../../src/layers/milkyWay/field/stages/utils/createFieldRig';
import { createFieldState } from '../../../../src/layers/milkyWay/field/stages/utils/createFieldState';
import { createFieldProbe } from '../../../../src/layers/milkyWay/field/probe/utils/createFieldProbe';
import { destroyField } from '../../../../src/layers/milkyWay/field/stages/utils/destroyField';
import { encodeField } from '../../../../src/layers/milkyWay/field/utils/encodeField';
import { fieldDrawable } from '../../../../src/layers/milkyWay/field/stages/utils/fieldDrawable';
import { planField } from '../../../../src/layers/milkyWay/field/utils/planField';
import { createFieldModelSlot } from '../../../../src/layers/milkyWay/field/model/utils/createFieldModelSlot';
import { fieldMixtureInputOf } from '../../../../src/layers/milkyWay/field/stages/utils/fieldMixtureInputOf';
import { sameRequest } from '../../../../src/utils/loading/sameRequest';
import { syncField } from '../../../../src/layers/milkyWay/field/stages/utils/syncField';
import { drawFieldOverlay } from '../../../../src/layers/milkyWay/field/overlay/render/draw/drawFieldOverlay';
import { readbackOrientation } from '../../../../src/layers/milkyWay/field/ismMap/render/jobs/readbackOrientation';
import { ismTexture } from '../../../../src/layers/milkyWay/field/ismMap/resident/utils/ismTexture';
import type { FieldHostTuning } from '../../../../src/layers/milkyWay/field/host/@types/FieldHostTuning';
import { createGalaxyRenderTargets } from './gpu/createGalaxyRenderTargets';
import type { TargetDivisors } from '../../@types/engine/TargetDivisors';
import { readTextureChannelSum } from './gpu/readTextureChannelSum';
import { createOrbitCameraInput } from './camera/createOrbitCameraInput';
import { createPassTimingWindows } from './timing/createPassTimingWindows';
import { beginClearPass } from '../../../../src/services/gpu/lib/beginClearPass';
import { encodeBloom } from '../../../../src/services/gpu/renderers/bloom/render/encode/encodeBloom';
import { toBloomPassInputs } from './post/toBloomPassInputs';
import { createGradePipeline, GRADE_LAYOUT } from './post/createGradePipeline';
import { bindGroup } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { createCloudPipelines } from './sprites/createCloudPipelines';
import { encodeFieldComposites } from '../../../../src/layers/milkyWay/field/host/render/encodeFieldComposites';
import { encodeStarPass } from './sprites/encodeStarPass';
import { encodeTransmittanceDust } from './sprites/encodeTransmittanceDust';
import { createArmRidgeDebugSample } from './field/createArmRidgeDebugSample';
import { createIsmMapDustCdfScanDebugSample } from './ismMap/createIsmMapDustCdfScanDebugSample';
import { createGalaxyModel } from './model/createGalaxyModel';
import { gradeIsActive } from './post/gradeIsActive';
import { toMilkyWayCloudTuning } from './sprites/toMilkyWayCloudTuning';
import { deriveFrameView } from './frame/deriveFrameView';
import { fieldHostRender } from './frame/fieldHostRender';
import { createOffscreenProbe } from './probe/createOffscreenProbe';
import { CLOUD_UNIFORM_FLOATS, packCloudUniforms } from './sprites/packCloudUniforms';
import {
  GRADE_UNIFORM_BUFFER_SIZE,
  GRADE_UNIFORM_FLOATS,
  packGradeUniforms,
} from './post/packGradeUniforms';
import { createBloomRenderer } from '../../../../src/services/gpu/renderers/bloom/render/bloomRenderer';
import { ready } from '../../../../src/services/gpu/ready';
import { destroyRenderer } from '../../../../src/services/gpu/destroyRenderer';
import { compileAllSpecs } from '../../../../src/services/gpu/compileAllSpecs';
import { createCompositorRenderer } from '../../../../src/services/gpu/renderers/compositor/render/compositorRenderer';
import { drawComposite } from '../../../../src/services/gpu/renderers/compositor/render/draw/drawComposite';
import { createExtinctionRenderer } from '../../../../src/services/gpu/renderers/extinction/render/extinctionRenderer';
import { extinctionBindGroup } from '../../../../src/services/gpu/renderers/extinction/utils/extinctionBindGroup';
import { createAdditiveUpsampleRenderer } from '../../../../src/services/gpu/renderers/upsample/render/additiveUpsampleRenderer';
import { createExtinctedUpsampleRenderer } from '../../../../src/services/gpu/renderers/upsample/render/extinctedUpsampleRenderer';
import { drawUpsample } from '../../../../src/services/gpu/renderers/upsample/render/draw/drawUpsample';
import type { ToolFrameView } from './frame/deriveFrameView';
import { DEFAULT_RENDER_SETTINGS } from '../data/defaultRenderSettings';
import { DEFAULT_LOD_SETTINGS } from '../data/defaultLodSettings';
import { DUST_MAP_FORMAT } from '../../../../src/layers/milkyWay/field/host/data/dustMapFormat';
import { FIELD_TARGET_IDS } from '../../../../src/layers/milkyWay/field/data/fieldTargetIds';

/** HDR working format for the scene + bloom pyramid — the runtime's `hdr` row. */
const HDR: GPUTextureFormat = 'rgba16float';

/** rAF deltas kept for the median — one second at 60 Hz. */
const FRAME_WINDOW = 60;

/** Timestamp spans kept per slot for its rolling mean — same window. */
const PASS_WINDOW = 60;

/**
 * Frames a slot may go unreported before its row is dropped. The query set
 * retains a gated-off pass's last tick values, so a row that stops running has
 * to disappear rather than freeze at a stale-but-plausible number.
 */
const PASS_STALE_FRAMES = 30;

/** How often the engine hands a `PerfReport` to the UI. */
const PERF_REPORT_INTERVAL_MS = 500;

/**
 * How often the engine hands a `MilkyWayFadeReadout` to the UI. Five times the
 * perf cadence: the fade tracks the camera, so at the perf interval a wheel
 * zoom would land a half-second before the numbers explaining it did.
 */
const FADE_REPORT_INTERVAL_MS = 100;

/**
 * GPU orchestration for the v1 sprite tier and the post
 * chain: device, targets, per-frame encode. The whole analytic field belongs
 * to the field host (`createFieldRig` and `syncField`, shared with the app); galaxy state to
 * `model/createGalaxyModel.ts`; camera to `createOrbitCameraInput`;
 * `timing/timingSlots.ts` is the one account of the pass chain. What is still
 * DUPLICATED here rather than shared is `runBloom`'s pass order and the cloud
 * pipelines, so a runtime sequence change must be mirrored by hand.
 */
export async function createGalaxyEngine(
  canvas: HTMLCanvasElement,
  opts: GalaxyEngineOptions = {},
): Promise<GalaxyEngineHandle> {
  // ---- device + canvas ----
  if (!navigator.gpu) throw new Error('no-webgpu');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('no-adapter');
  // WebGPU features are opt-in both ways: requesting one the adapter lacks
  // throws, not requesting one it has leaves it off the device. Mirror the
  // adapter's advertised set, matching `services/gpu/device.ts`; on an
  // adapter without it, `createGpuTimingService` takes its no-op branch.
  const requiredFeatures: GPUFeatureName[] = [];
  if (adapter.features.has('timestamp-query')) requiredFeatures.push('timestamp-query');
  const device = await adapter.requestDevice({ requiredFeatures });
  const ctx = canvas.getContext('webgpu') as GPUCanvasContext;
  // Swap-chain config copied from `services/gpu/device.ts`:
  // `getPreferredCanvasFormat()` is NON-sRGB (`bgra8unorm` on macOS), so no
  // transfer function applies between the compositor's tone-mapped output and
  // the display. `alphaMode: 'premultiplied'` matches too, so the two chains
  // cannot quietly diverge there.
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'premultiplied' });

  // ---- ownership ledger ----
  // Every engine-scope GPU allocation registers at its own allocation site;
  // `dispose` walks this in reverse. An HMR remount hands the next engine the
  // same canvas, so a missed registration leaks a full set per remount.
  // Resources that own their own teardown (`targets`, `model`, `host`,
  // `bloomPyramid`, `compositor`, `aggregateUpsample`) keep delegating and are
  // deliberately absent here — which is also why nothing registered here is
  // ever reassigned.
  const owned: { destroy(): void }[] = [];
  const own = <T extends { destroy(): void }>(resource: T): T => {
    owned.push(resource);
    return resource;
  };

  // ---- static fullscreen-billboard quad ----
  const quad = own(
    device.createBuffer({
      label: 'galaxy:quad',
      size: 6 * 2 * 4,
      usage: GPUBufferUsage.VERTEX,
      mappedAtCreation: true,
    }),
  );
  new Float32Array(quad.getMappedRange()).set([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
  quad.unmap();

  // One internal render bag, merged by `setRender`. Seeded from the same two
  // constants the UI pushes on its first sync, so it can't drift from the
  // store slice + preset envelope — and, through them, the app's own
  // defaults. Declared before the model: its rebuild gates read it.
  const render = { ...DEFAULT_RENDER_SETTINGS, ...DEFAULT_LOD_SETTINGS };

  // ---- the analytic field: the host the app shares ----
  // `debug` carries the renderer and readbacks only the tool's diagnostics
  // reach. Both hooks feed `model`, which is in scope by the time either fires
  // (nothing rebuilds at construction).
  const rig = createFieldRig(device, {
    hdrFormat: HDR,
    dustMapFormat: DUST_MAP_FORMAT,
    overlays: true,
  });
  // The ISM copy's landing is the seeding view's cue; `model` is in scope by the time it fires.
  const fieldState = createFieldState(rig.ism, () => model.noteIsmMapLanded());
  // The tool's field model, built by the worker pool from the same slot the app uses. The tool
  // draws every frame, so a landing needs no render request.
  const fieldModelSlot = createFieldModelSlot(() => {});
  const fieldProbe = createFieldProbe(rig, fieldState);
  // The tool has no frame executor to gate on declarations: land every field pipeline at setup.
  await Promise.all([rig.field, rig.ism, rig.placement, rig.overlay!].map(compileAllSpecs));

  // Tool-only grade trailer — see `packGradeUniforms` for the lanes. The bloom
  // and compositor uniforms are owned by their shared factories below.
  const gradeBuf = own(
    device.createBuffer({
      label: 'galaxy:grade',
      size: GRADE_UNIFORM_BUFFER_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }),
  );

  // ---- sprite-billboard pipelines: `createCloudPipelines.ts` ----
  // See that module's header for the "ONE uniform buffer per pass" and
  // "SEPARATE shader module per pass" landmines. `starUbo`/`dustUbo` are its
  // allocations, registered in this file's ownership ledger here.
  const cloudPipelines = await createCloudPipelines({ device, hdrFormat: HDR });
  const starUbo = own(cloudPipelines.starUbo);
  const dustUbo = own(cloudPipelines.dustUbo);
  const { starPipe, dustPipe, starBG, dustBG } = cloudPipelines;

  // Numeric-validation exception (armRidge.wesl vs. arms/utils/armRidge*.ts) —
  // see createArmRidgeDebugSample.ts's own header.
  const armRidgeDebugSample = await createArmRidgeDebugSample(device);
  // Numeric-validation exception (ismMapDustCdfScan.wesl vs.
  // buildIsmMapDustCdf.ts) — see createIsmMapDustCdfScanDebugSample.ts's own
  // header.
  const ismMapDustCdfScanDebugSample = await createIsmMapDustCdfScanDebugSample(device);

  // ---- the aggregate composite: the RUNTIME's additive upsample ----
  // Fully generic — a covering-triangle 4-tap low-pass of whatever view it is
  // handed, additively blended into an `rgba16float` target. Its `draw`
  // rebuilds its bind group per call, so a reallocated aggregate view needs no
  // invalidation here.
  const aggregateUpsampleRenderer = createAdditiveUpsampleRenderer(device, { targetFormat: HDR });
  // The field composites are dimmed by the runtime's extinction group; the tool has no dust map,
  // so it binds the tau = 0 placeholder and the composite is the plain additive sum.
  const fieldUpsampleRenderer = createExtinctedUpsampleRenderer(device, { targetFormat: HDR });
  const extinctionRenderer = createExtinctionRenderer(device, 'galaxyTool');

  // ---- post chain: the RUNTIME's bloom pyramid + compositor ----
  // Both factories own their pipelines, samplers, and uniform buffers, and
  // both link the runtime's shaders (this tool's `wesl.toml` root is the runtime's).
  // Nothing about the glow or the tone curve is re-implemented here.
  const bloomRenderer = createBloomRenderer(device, { targetFormat: HDR });
  const compositorRenderer = createCompositorRenderer(device, {
    blend: 'replace',
    dstFormat: format,
    film: false,
  });
  // No frame executor here: compile what the bench draws before its first frame, so `ready`
  // hands each renderer back at once. The tool hosts no film look, so no film bloom renderer.
  await Promise.all(
    [aggregateUpsampleRenderer, fieldUpsampleRenderer, bloomRenderer, compositorRenderer].map(
      compileAllSpecs,
    ),
  );
  const aggregateUpsample = ready(device, aggregateUpsampleRenderer)!;
  const fieldUpsample = ready(device, fieldUpsampleRenderer)!;
  const noExtinction = extinctionBindGroup(
    extinctionRenderer,
    { sampledColour: () => null } as unknown as SlabView,
    {
      rv: 3.1,
      redness: 1,
    },
  );
  const bloom = ready(device, bloomRenderer)!;
  const compositor = ready(device, compositorRenderer)!;

  // ---- the one tool-only post pipeline: `createGradePipeline.ts` ----
  const { gradePipe, gradeSampler } = await createGradePipeline({
    device,
    swapFormat: format,
  });

  // ---- the galaxy itself: sprite buffers, extras, readback diagnostics ----
  // The model holds what the field host is tuned from (geometry, tuning,
  // seed, extras); `drawFrame` hands it over once per frame.
  const model = await createGalaxyModel({
    device,
    ismMapData: () => fieldState.ismCopy.current(),
    readOrientation: (grid) => readbackOrientation(rig.ism, grid),
    writeRingMeans: (means) => device.queue.writeBuffer(rig.ism.resources.ringMeans, 0, means),
    render,
    onStats: opts.onStats,
    onOrientationDiagnostics: opts.onOrientationDiagnostics,
  });

  // ---- size-dependent targets: HDR scene + star aggregate + bloom mips + LDR ----
  // Allocates nothing yet — the first `rebuildAll` is the unconditional one
  // below the ResizeObserver, once the canvas has adopted its backing size.
  const targets = createGalaxyRenderTargets(device, canvas, {
    hdr: HDR,
    swap: format,
    dustMap: DUST_MAP_FORMAT,
  });

  // ---- camera state (orbit) ----
  const camera = createOrbitCameraInput(canvas, { autoRotate: opts.autoRotate !== false });

  // The targets module never reads the render bag, so every divisor is handed
  // at once.
  const allDivisors = (): TargetDivisors => ({
    aggregate: render.aggregateDivisor,
    field: render.fieldDivisor,
    dustMap: render.dustDivisor,
    extras: render.extrasDivisor,
    shells: render.shellsDivisor,
    young: render.youngDivisor,
    dig: render.digDivisor,
  });

  // Reused scratch for the per-frame uniform packs — no per-frame allocation.
  // One scratch serves both cloud passes: each pack writes every lane before
  // its `writeBuffer`, so nothing of the star pass's fill survives into the
  // dust pass's (the BUFFERS still have to be separate — see
  // `makeCloudUniformBuffer`).
  const cloudData = new Float32Array(CLOUD_UNIFORM_FLOATS);
  const gradeData = new Float32Array(GRADE_UNIFORM_FLOATS);

  // Every knob reaches the next frame through the uniform pack or the field
  // host's per-frame tuning, so a merge is all that's needed — except the
  // divisors, which size render targets and own their comparisons downstream.
  function setRender(patch: Partial<RenderSettings & LodSettings>): void {
    Object.assign(render, patch);
    targets.setDivisors(allDivisors());
  }

  /** The field host's whole tuning for this frame; null until `setParams` gives the galaxy a geometry. */
  function fieldHostTuning(views: ToolFrameView): FieldHostTuning | null {
    const geometry = model.geometry;
    if (!geometry) return null;
    return {
      geometry,
      seed: model.seed,
      extras: model.fieldExtras,
      field: model.fieldTuning,
      render: fieldHostRender(render, views, model.ismMapSeedingView),
    };
  }

  // ---- resize ----
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const backingSize = (): Vec2 => [
    Math.max(1, Math.floor(canvas.clientWidth * dpr)),
    Math.max(1, Math.floor(canvas.clientHeight * dpr)),
  ];
  function resize(): void {
    const [w, h] = backingSize();
    if (w === canvas.width && h === canvas.height) return;
    canvas.width = w;
    canvas.height = h;
    targets.rebuildAll(allDivisors());
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  // Adopt the backing size and allocate UNCONDITIONALLY rather than leaning on
  // `resize`: an HMR remount hands the new engine the SAME canvas node,
  // already at the right size, so `resize`'s early return would leave this
  // engine with no targets at all and the first `drawFrame` would throw on
  // `aggregateTex`. Every input `rebuildAll` reads — the device, the backing
  // size, the four divisors — is live by here.
  const [initialW, initialH] = backingSize();
  canvas.width = initialW;
  canvas.height = initialH;
  targets.rebuildAll(allDivisors());

  // ---- perf instrumentation ----

  // The honest instrument: wall time between consecutive rAF callbacks. Marked
  // from `rafLoop` rather than `drawFrame`, so the matcher's offscreen frames
  // (`sample`, `grab`, `step`) never enter the window — those render off the
  // rAF cadence and would read as impossibly fast frames.
  const frameTimer = createFrameTimer(FRAME_WINDOW);

  // The ordinal instrument: the runtime's timing service, imported whole. It
  // allocates nothing when the gate is off or the adapter lacks the feature.
  const timing = createGpuTimingService(device, hasUrlGate('gpuTimings'), TIMING_SLOTS);

  // Per-slot rolling means, accumulated off the service's subscription. See
  // createPassTimingWindows for why rows keep TIMING_SLOTS order and why a
  // slot is dropped after PASS_STALE_FRAMES unreported frames.
  const passTimingWindows = createPassTimingWindows(TIMING_SLOTS, PASS_WINDOW, PASS_STALE_FRAMES);
  const unsubscribeTiming = timing.subscribe((frame) => passTimingWindows.record(frame));
  const passTimings = (): readonly PassTiming[] => passTimingWindows.timings();

  // ---- post chain encoding ----

  /**
   * encodePost — sceneTex through the shared compositor (exposure + one tone
   * curve) into `dstView`, then, only if a tool-only grade knob is off
   * identity, through the local grade trailer. `scratchView` is the LDR
   * intermediate the trailer reads; it must match `dstView`'s size and format,
   * and is untouched when the trailer is skipped.
   * `timed` is false for the offscreen readback paths (`sample`, `grab`):
   * letting them attach `timestampWrites` would overwrite the on-screen
   * composite's ticks with an offscreen pass's, marking slots consumed on a
   * frame they didn't belong to.
   */
  function encodePost(
    enc: GPUCommandEncoder,
    dstView: GPUTextureView,
    scratchView: GPUTextureView,
    timed: boolean,
  ): void {
    const graded = gradeIsActive(render);
    const compositeWrites = timed ? timing.descriptorFor('composite') : undefined;
    const tonePass = beginClearPass(
      enc,
      'galaxy:compositePass',
      graded ? scratchView : dstView,
      compositeWrites,
      1,
    );
    drawComposite(
      tonePass,
      compositor,
      targets.sceneTex.createView(),
      'replace',
      // Both HDR fields zero: the tool configures an SDR swap chain, where
      // spilled over-white energy would just clamp back to 1.0. The app's own
      // SDR path passes the same zeros — see ToneMap's field docs.
      { exposure: render.exposure, curve: render.tonemap, hdrKnee: 0, hdrHeadroom: 0, film: null },
    );
    tonePass.end();
    if (!graded) return;

    packGradeUniforms(render, gradeData);
    device.queue.writeBuffer(gradeBuf, 0, gradeData);
    // Reached only when the trailer is live, so the `'grade'` slot is consumed
    // exactly on the frames the pass runs — which is what makes the row vanish
    // from the HUD (rather than freeze) when the knobs return to identity.
    const gradeWrites = timed ? timing.descriptorFor('grade') : undefined;
    const gradePass = beginClearPass(enc, 'galaxy:gradePass', dstView, gradeWrites, 1);
    gradePass.setPipeline(gradePipe);
    gradePass.setBindGroup(
      0,
      bindGroup(device, GRADE_LAYOUT, {
        gradeSampler,
        gradeSource: scratchView,
        gradeParams: gradeBuf,
      }),
    );
    gradePass.draw(3);
    gradePass.end();
  }

  // ---- frame loop ----
  // `drawFrame`'s own clock, and NOT the perf median's. This one is clamped
  // and advances on the offscreen paths too (`step`, `sample`, `grab`);
  // `createFrameTimer`'s is unclamped and advances only on rAF callbacks.
  // Folding them would silently change animation timing under a frame hitch.
  let prev = performance.now();
  // Last frame's fade, published by `rafLoop` on its own cadence. Null until the
  // first `drawFrame`; the offscreen paths write it too, which is harmless —
  // they render the same camera the on-screen frame does.
  let lastFade: MilkyWayFadeReadout | null = null;

  function drawFrame(now: number): void {
    // Clamped so a long stall (tab restore, shader recompile) can't teleport
    // the damped camera.
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;

    const { eye, target, fov, dist } = camera.update(dt, now);
    const shiftX = camera.shiftX(canvas.clientWidth);
    // Every camera-and-settings derivation for this frame, in one pure call —
    // the sprite passes and BOTH field headers below read the same objects out
    // of it, which is what keeps the two representations of the cloud summing
    // to the same image as they fade and dim.
    const frameView = deriveFrameView({
      eye,
      target,
      fov,
      dist,
      shiftX,
      viewportPx: [canvas.width, canvas.height],
      render,
    });
    const { viewProj: vp, fade, galaxyWeight, debugViews } = frameView;
    lastFade = fade;

    // Two packs of the same struct, differing only in `viewportPx`: star gets
    // the AGGREGATE's dimensions (`stars.wesl` clamps sprite half-extents
    // against it), dust gets the canvas's. `fadeAlpha` carries
    // `debugGalaxyWeight`, dimming the legacy sprites as the analytic field's
    // shaders do.
    const tuning = toMilkyWayCloudTuning(render, model.starCount);
    const aggregatePx = targets.reducedSize(render.aggregateDivisor);
    // Each pack's own target height gives its focal term (symmetric fovY).
    const pxPerRadOf = (heightPx: number): number => heightPx / (2 * Math.tan(fov / 2));
    // `model` is the identity here, so the world eye IS the model-space eye.
    packCloudUniforms(
      vp,
      eye,
      aggregatePx,
      pxPerRadOf(aggregatePx[1]),
      tuning,
      fade.alpha * galaxyWeight,
      cloudData,
    );
    device.queue.writeBuffer(starUbo, 0, cloudData);
    packCloudUniforms(
      vp,
      eye,
      [canvas.width, canvas.height],
      pxPerRadOf(canvas.height),
      tuning,
      fade.alpha * galaxyWeight,
      cloudData,
    );
    device.queue.writeBuffer(dustUbo, 0, cloudData);

    // Before the encoder exists, not after: a rebuild can destroy and replace
    // `bubbleComps`'s buffer, which a recorded draw would already be holding,
    // and the orientation chain submits an encoder of its own that must
    // precede this frame's. The host's order is the app planner's: tune,
    // step, then one plan the encode and the composites both read.
    const { bubblesLive } = model.ensureFresh();
    const hostTuning = fieldHostTuning(frameView);
    if (hostTuning) {
      // Every knob edit reaches the worker as a new input; the slot keeps the old model drawing
      // until the new one lands.
      const input = fieldMixtureInputOf(hostTuning);
      // One build in flight: a drag's newer inputs wait, and the latest goes out when it lands.
      const busy = ['loading', 'committing'].includes(fieldModelSlot.state().kind);
      if (!busy && !sameRequest(fieldModelSlot.lastRequest(), input)) {
        void fieldModelSlot.load(input);
      }
    }
    const { rebuilt } = syncField(rig, fieldState, hostTuning, fieldModelSlot, () =>
      model.noteIsmMapLanded(),
    );
    if (rebuilt.orientationGrid) model.noteOrientationRebuilt(rebuilt.orientationGrid);
    const fieldReady = ready(device, rig.field);
    const ismReady = ready(device, rig.ism);
    const overlayReady = ready(device, rig.overlay!);
    // Untuned or still compiling and baking, the field plans and encodes nothing; this gate is
    // for the tool's dust view and overlays below, which the plan does not cover.
    const fieldLive =
      render.analyticField &&
      hostTuning !== null &&
      fieldReady !== null &&
      ismReady !== null &&
      overlayReady !== null &&
      fieldDrawable(rig, fieldState);
    const plan =
      fieldLive && hostTuning
        ? planField(fieldState, hostTuning, FIELD_TARGET_IDS, frameView.camera.eye)
        : null;

    const timingCtx = timing.beginFrame();
    const enc = device.createCommandEncoder({ label: 'galaxy:frame' });
    // Star pass: additive billboards into the reduced-resolution aggregate,
    // like the app's `mw-aggregate` row. `spriteField` OFF empties this list:
    // sprites off means sprite COST off, `encodeStarPass` issuing only its
    // clear. The debug views never suppress a draw; they dim the galaxy
    // through fadeAlpha's debugGalaxyWeight factor. No `setViewport`: the
    // aggregate's default viewport is the size the uniform was packed with.
    const starInstances: InstanceDraw[] = render.spriteField ? model.starInstances() : [];
    encodeStarPass({
      enc,
      timestampWrites: timing.descriptorFor('stars'),
      targetView: targets.aggregateTex.createView(),
      pipeline: starPipe,
      bindGroup: starBG,
      quad,
      instances: starInstances,
    });
    // Read per frame, not captured: a resize or a divisor drag replaces rows.
    const fieldTargets = targets.fieldTargets;
    if (fieldLive && plan && hostTuning) {
      encodeField(
        enc,
        rig,
        fieldState,
        { field: fieldReady, ism: ismReady },
        {
          tuning: hostTuning,
          plan,
          camera: frameView.camera,
          exposure: render.analyticExposure,
          fade: fade.alpha,
          targets: fieldTargets,
          timestampWrites: (id) =>
            timing.descriptorFor(id === 'field' || id === 'dustMap' ? id : `hii:${id}`),
        },
      );
    }

    // Scene pass: the aggregate folded into HDR, then transmittance dust over
    // it. The order matches the app's HDR content order — dust multiplies the
    // upsampled starlight, silhouetting a lane against the glow it blocks.
    {
      // One `'scene'` slot for the upsample AND dust — they share this pass,
      // and a timestamp pair brackets a pass. See TIMING_SLOTS.
      const sceneWrites = timing.descriptorFor('scene');
      const pass = beginClearPass(
        enc,
        'galaxy:scenePass',
        targets.sceneTex.createView(),
        sceneWrites,
        1,
      );
      // Every representation here is additive into the SAME attachment, so the
      // crossfade is just which of them ran this frame, each already carrying
      // its own weight — summation order carries no meaning. The tool-only
      // dust view shares the gate its pass ran under inside `encodeField`.
      drawUpsample(pass, aggregateUpsample, targets.aggregateTex.createView());
      if (fieldLive && plan) {
        encodeFieldComposites(pass, fieldUpsample, noExtinction, plan, fieldTargets);
        if (debugViews.dust > 0) drawUpsample(pass, aggregateUpsample, fieldTargets.dustView.view);
        // The three diagnostics present straight into `sceneTex` at full
        // canvas resolution — a divisor-matched offscreen and the upsample's
        // 4-tap reconstruction are both wrong for them; see the field pass.
        // All three blend additively into whatever the composites added.
        // `bubbles` takes both conjuncts, neither the other's duplicate:
        // `bubblesLive` is "a consumer wants this", `bubbleComps.count` is
        // "we have geometry to draw". Nothing rebuilds on the falling edge,
        // so the count outlives the overlay being switched off.
        drawFieldOverlay(pass, overlayReady, rig.field, rig.ism, {
          ismMap: debugViews.ismMap > 0,
          orientation: debugViews.orientation > 0,
          bubbles:
            bubblesLive && model.bubbleComps.count > 0
              ? { buf: model.bubbleComps.getBuffer(), count: model.bubbleComps.count }
              : null,
        });
      }
      // Primary AND extras, under no `spriteField` gate: the legacy DUST half
      // gates UPSTREAM of generation. `legacyDustEnabled` off makes
      // `engineBridge`'s `paramsForEngine` hand `spriteDust: 0`, so no dust
      // buffer is allocated and this list is empty. A gate here would
      // double-gate the dust pill behind the star pill.
      const dustInstances = model.dustInstances();
      encodeTransmittanceDust(pass, dustPipe, dustBG, quad, dustInstances);
      pass.end();
    }
    encodeBloom(
      enc,
      bloom,
      toBloomPassInputs(targets, {
        threshold: render.bloomThreshold,
        strength: render.bloom,
        timestamps: timing.descriptorFor('bloom'),
      }),
    );
    encodePost(enc, ctx.getCurrentTexture().createView(), targets.ldrTex.createView(), true);
    // Resolve + copy the query set into this frame's staging buffer. Must be
    // recorded into the encoder before it is finished, and the service's own
    // `mapAsync` is deferred to a microtask so it lands after this submit —
    // don't add synchronisation of any kind around it.
    timing.endFrame(timingCtx, enc);
    device.queue.submit([enc.finish()]);
  }

  // ---- headless readback paths ----
  // Owns its own allocations, so it is absent from the ownership ledger and
  // `dispose` calls its `destroy` alongside the other self-owning modules.
  const offscreenProbe = createOffscreenProbe({
    device,
    format,
    drawFrame,
    encodePost,
    starCount: () => model.starCount,
  });

  // Both readouts drive React state, so a per-frame dispatch would put the
  // readout's own re-render inside the frame it is describing.
  const perfReport = createReportThrottle(PERF_REPORT_INTERVAL_MS);
  const fadeReport = createReportThrottle(FADE_REPORT_INTERVAL_MS);

  const rafLoop = createRafLoop((now) => {
    frameTimer.mark(now);
    drawFrame(now);
    // `lastFade` first: nothing to publish yet must not consume the interval.
    if (lastFade && fadeReport.due(now)) opts.onFade?.(lastFade);
    if (perfReport.due(now)) {
      const frameMs = frameTimer.medianMs();
      opts.onPerf?.({
        frameMs,
        fps: frameMs > 0 ? 1000 / frameMs : 0,
        passes: passTimings(),
        timingEnabled: timing.enabled,
      });
    }
  });
  rafLoop.start();

  return {
    setParams: model.setParams,
    setRender,
    setFieldTuning: model.setFieldTuning,
    setView: camera.setView,
    setAutoRotate: camera.setAutoRotate,
    setInsets: camera.setInsets,
    setExtras: model.setExtras,
    step: (now?: number): void => drawFrame(now ?? performance.now()),
    sample: offscreenProbe.sample,
    getCamera: camera.getCamera,
    // The ISM-map generator's packed output (ismMapFluidPack.wesl) — a
    // persistent GPU texture, always non-null, whose CONTENT is only
    // meaningful once the `ismMap` stage row has run at least once (setParams).
    getIsmMapTexture: (): GPUTexture => ismTexture(rig.ism, 'map'),
    // The CPU-side readback of the same output (`createIsmMapReadbacks`):
    // null until the first one lands. `placeDust.wesl` reads the GPU texture
    // directly, never this readback; it feeds the seeding debug view and
    // `youngStars.invMeanNorm`'s contrast normalisation instead.
    getIsmMapData: (): GalaxyIsmMap | null => fieldState.ismCopy.current(),
    // Debug-only: composes the field renderer's own probe share with the
    // readbacks that need `device`/`targets` and so can't live inside it —
    // see `GalaxyProbeApi.d.ts` for the full member docs. No production
    // caller touches this.
    probe: {
      peekRecords: fieldProbe.peekRecords,
      requestDustPlacementReadback: fieldProbe.requestDustPlacementReadback,
      requestArmSpurCloudPlacementReadback: fieldProbe.requestArmSpurCloudPlacementReadback,
      requestArmCloudPlacementReadback: fieldProbe.requestArmCloudPlacementReadback,
      requestDigVeilPlacementReadback: fieldProbe.requestDigVeilPlacementReadback,
      get fieldCounts() {
        return fieldProbe.fieldCounts;
      },
      get hiiSegments() {
        return fieldProbe.hiiSegments;
      },
      get armCloudReservation() {
        return fieldProbe.armCloudReservation;
      },
      get spurCloudReservation() {
        return fieldProbe.spurCloudReservation;
      },
      requestRingMeansReadback: fieldProbe.requestRingMeansReadback,
      requestArmRidgeSampleReadback: (): Promise<Float32Array> =>
        armRidgeDebugSample.dispatchAndReadback(),
      requestIsmMapDustCdfScanReadback: () => ismMapDustCdfScanDebugSample.dispatchAndReadback(),
      // Observes dustMap/fragment.wesl's ACTUAL rendered output (not the
      // dustRenormBuffer both the compute kernel and a buffer readback would
      // read directly), so this catches a dropped/misrouted consuming
      // multiply a buffer-only check cannot. `targets.dustMapTex` is read
      // live, not captured, since a resize or divisor drag replaces it.
      requestDustMapChannelSum: () => readTextureChannelSum(device, targets.dustMapTex),
      // Draws ONLY the arm-cloud reservation's instance range into
      // `targets.fieldTex`, through the SAME `fieldSplatPipe`/`fieldSplatBG`
      // the production draw uses, so the REAL fragment shader's
      // `armCloudRenorm[0]` read is exercised, not just the reduction. The
      // sum is directly comparable to `armCloudReservation.flux`.
      // `targets.fieldTex` is safely clobbered: the next frame redraws it.
      async requestArmCloudRenderedFluxSum(): Promise<number | null> {
        const reservation = fieldProbe.armCloudReservation;
        if (!reservation) return null;
        if (!fieldProbe.drawFieldRange(targets.fieldTargets, reservation.offset, reservation.count))
          return null;
        return readTextureChannelSum(device, targets.fieldTex);
      },
      // The spur-cloud twin of `requestArmCloudRenderedFluxSum` above.
      async requestArmSpurCloudRenderedFluxSum(): Promise<number | null> {
        const reservation = fieldProbe.spurCloudReservation;
        if (!reservation) return null;
        if (!fieldProbe.drawFieldRange(targets.fieldTargets, reservation.offset, reservation.count))
          return null;
        return readTextureChannelSum(device, targets.fieldTex);
      },
    },
    grab: offscreenProbe.grab,
    dispose(): void {
      rafLoop.stop();
      unsubscribeTiming();
      timing.destroy();
      destroyRenderer(bloomRenderer);
      destroyRenderer(compositorRenderer);
      destroyRenderer(aggregateUpsampleRenderer);
      destroyRenderer(fieldUpsampleRenderer);
      destroyRenderer(extinctionRenderer);
      fieldModelSlot.cancel();
      destroyField(rig, fieldState);
      armRidgeDebugSample.dispose();
      ismMapDustCdfScanDebugSample.dispose();
      // The size-dependent targets outlive every other resource here — the
      // only ones reallocated on resize, so an engine torn down and rebuilt
      // (an HMR remount hands the new engine the same canvas) must destroy
      // them explicitly rather than relying on the ownership ledger.
      targets.destroy();
      offscreenProbe.destroy();
      model.destroy();
      for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy();
      ro.disconnect();
      camera.dispose();
    },
  };
}
