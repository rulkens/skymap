/**
 * createGalaxyModel — what a galaxy IS, as opposed to how a frame draws it:
 * the central galaxy's sprite buffers, the background extras, the bubble
 * overlay's placements and the ISM readbacks' diagnostics. The analytic field
 * belongs to the field host; this file exposes what the engine puts into its
 * `FieldHostTuning` (`geometry`, `fieldExtras`, `fieldTuning`, `seed`).
 * `setParams` / `setFieldTuning` / `setExtras` are the only writers; a tuning
 * slider is a CPU rebuild rather than a regenerate.
 */

import { vertexBuffer } from '../../../../../src/services/gpu/resources/vertexBuffer';
import type { DebugViewKind } from '../../../../../src/layers/milkyWay/field/header/@types/DebugViewKind';
import type { EngineStats } from '../../../@types/engine/EngineStats';
import type { InstanceDraw } from '../../../@types/engine/InstanceDraw';
import type { LodSettings } from '../../../@types/engine/LodSettings';
import type { OrientationDiagnostics } from '../../../@types/engine/OrientationDiagnostics';
import type { RenderSettings } from '../../../@types/engine/RenderSettings';
import type { IsmMapSeedingLanes } from '../../../../../src/layers/milkyWay/field/header/@types/IsmMapSeedingLanes';

import type { ExtraGalaxySpec } from '../../../../../src/@types/galaxy/ExtraGalaxySpec';
import type { GalaxyDescription } from '../../../../../src/@types/galaxy/GalaxyDescription';
import type { GalaxyFieldTuning } from '../../../../../src/layers/milkyWay/field/mixture/@types/GalaxyFieldTuning';
import type { GalaxyParams } from '../../../../../src/@types/galaxy/GalaxyParams';
import type { GalaxyIsmMap } from '../../../../../src/@types/galaxy/GalaxyIsmMap';
import type { GalaxyIsmMapOrientation } from '../../../../../src/layers/milkyWay/field/ismMap/@types/GalaxyIsmMapOrientation';

import { createGenerationPipelines } from '../../../../../src/services/engine/galaxyGenerator/v1/createGenerationPipelines';
import { GENERATION_UNIFORMS } from '../../../../../src/services/engine/galaxyGenerator/shared/generationUniformsLayout';
import { buildDustBubblePlacements } from '../../../../../src/layers/milkyWay/field/dust/utils/buildDustBubblePlacements';
import { DEFAULT_GALAXY_FIELD_TUNING } from '../../../../../src/layers/milkyWay/field/mixture/utils/galaxyFieldMixture';
import type { GalaxyIsmMapGridRadius } from '../../../../../src/layers/milkyWay/field/ismMap/@types/GalaxyIsmMapGridRadius';
import { normalizeGenerationSeed } from '../../../../../src/utils/galaxy/normalizeGenerationSeed';
import { ismMapRingMeans } from '../../../../../src/utils/galaxy/ismMapRingMeans';
import { arrayMean } from '../../../../../src/utils/math/arrayMean';

import { DEBUG_VIEWS } from '../../data/debugViews';
import { createKeyedRebuild } from '../../../../../src/services/gpu/lib/createKeyedRebuild';
import { createRenderer } from '../../../../../src/services/gpu/createRenderer';
import { destroyRenderer } from '../../../../../src/services/gpu/destroyRenderer';
import { rendererDef } from '../../../../../src/services/gpu/rendererDef';
import { ensureBufferBytes } from '../../../../../src/services/gpu/resources/ensureBufferBytes';
import { generateGalaxy } from '../sprites/generateGalaxy';
import { orientationCoherenceStats } from '../ismMap/orientationCoherenceStats';
import { BUBBLE_PRESENT_VERTEX_LAYOUT } from '../../../../../src/layers/milkyWay/field/overlay/render/layouts/bubblePresentVertexLayout';
import { packBubbleInstances } from '../../../../../src/layers/milkyWay/field/overlay/utils/packBubbleInstances';
import { writeVertices } from '../../../../../src/utils/gpu/writeVertices';
import type { GalaxyFieldExtra } from '../../../../../src/layers/milkyWay/field/mixture/@types/GalaxyFieldExtra';
import { BUBBLE_BUDGET } from '../../../../../src/layers/milkyWay/field/dust/data/bubbleBudget';
import { HII_CAVITY_BUDGET } from '../../../../../src/layers/milkyWay/field/dust/data/hiiCavityBudget';
import { buildHiiCavityPlacements } from '../../../../../src/layers/milkyWay/field/dust/utils/buildHiiCavityPlacements';

/**
 * A single generated extra galaxy. The UBO is retained rather than destroyed
 * right after the generation submit, so its lifetime brackets the vertex
 * buffers it produced; the whole triple is torn down together on the next
 * `setExtras`. `fieldGeometry`/`transform` are what the field renderer
 * rebuilds this extra's world-space mixtures from, with no regenerate.
 */
type Extra = {
  starBuf: GPUBuffer;
  starCount: number;
  dustBuf: GPUBuffer | null;
  dustCount: number;
  ubo: GPUBuffer;
  fieldGeometry: GalaxyDescription;
  transform: Pick<ExtraGalaxySpec, 'pos' | 'scale' | 'rotY' | 'tiltX'>;
};

export type GalaxyModelDeps = {
  readonly device: GPUDevice;
  /** The CPU copy of the ISM map the field's asset slot holds; null until its first readback lands or while its grid moves. */
  readonly ismMapData: () => GalaxyIsmMap | null;
  /** One CPU read of the orientation field; null when the field went off. */
  readonly readOrientation: (
    grid: GalaxyIsmMapGridRadius,
  ) => Promise<GalaxyIsmMapOrientation | null>;
  /** Writes the per-ring means the ISM overlay reads: the non-fluid generator's seeding-view fallback. */
  readonly writeRingMeans: (means: Float32Array) => void;
  /** The engine's live bag, merged in place by `setRender`. Read for the bubble and seeding views. */
  readonly render: Readonly<RenderSettings & LodSettings>;
  readonly onStats?: (stats: EngineStats) => void;
  readonly onOrientationDiagnostics?: (diagnostics: OrientationDiagnostics) => void;
};

export type GalaxyModel = {
  setParams(params: GalaxyParams): Promise<void>;
  setFieldTuning(patch: Partial<GalaxyFieldTuning>): void;
  setExtras(specs: readonly ExtraGalaxySpec[]): Promise<void>;
  /**
   * Run the bubble overlay's rebuild gate. The caller must do this BEFORE the
   * frame's encoder exists: a rebuild can replace `bubbleComps`'s buffer,
   * which a recorded draw would already hold.
   */
  ensureFresh(): { readonly bubblesLive: boolean };

  /** The field host's two hooks: the ISM readback landed; the orientation field was rebuilt. */
  noteIsmMapLanded(): void;
  noteOrientationRebuilt(grid: GalaxyIsmMapGridRadius): void;

  readonly starCount: number;
  /** Null until the first `setParams`; the engine builds no `FieldHostTuning` before it. */
  readonly geometry: GalaxyDescription | null;
  /** A new array identity per `setExtras`, which is how the field's idempotence check sees the move. */
  readonly fieldExtras: readonly GalaxyFieldExtra[];
  readonly fieldTuning: GalaxyFieldTuning;
  readonly seed: number;
  /** The overlay's instance buffer and its live record count; read the buffer afresh each frame, a regrow replaces it. */
  readonly bubbleComps: { getBuffer(): GPUBuffer; readonly count: number };
  /**
   * The ISM-map "seeding" debug view's three scalar lanes. `globalMean` is
   * cached at the readback landing, not recomputed per frame; `weight` and
   * `cap` are read live, so a cap-slider drag updates the view without waiting
   * on a rebuild.
   */
  readonly ismMapSeedingView: IsmMapSeedingLanes;
  /**
   * Central galaxy then every extra. Rebuilt per call rather than cached: every
   * buffer in them is reallocated by `setParams`/`setExtras`, so a captured
   * list is a destroyed buffer.
   */
  starInstances(): InstanceDraw[];
  dustInstances(): InstanceDraw[];
  destroy(): void;
};

export async function createGalaxyModel(deps: GalaxyModelDeps): Promise<GalaxyModel> {
  const { device, render } = deps;
  let orientationGeneration = 0;

  // One debug view's live weight, through `DEBUG_VIEWS` rather than a named
  // settings key — what the rebuild gates' `wanted` predicates read.
  const viewIntensity = (kind: DebugViewKind): number => render[DEBUG_VIEWS[kind].intensityKey];

  // One `genUbo` for the CENTRAL galaxy only: `setParams` rewrites it in place
  // on every regeneration. Each extra gets its own per-extra UBO in
  // `setExtras` — packing N extras into one submit needs N distinct UBO
  // contents live at once, which one shared buffer cannot give.
  const genPipelines = await createGenerationPipelines(device);
  const genUbo = device.createBuffer({
    label: 'galaxy:genUbo',
    size: GENERATION_UNIFORMS.size,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  // The bubble-view overlay's own instance buffer (bubblePresent.wesl): a plain
  // VERTEX buffer, not a storage array — there is no per-fragment lookup by
  // index, just one instance-stepped attribute pair per placement, so it binds
  // into no 'auto'-layout bind group. Sized at both placement builders'
  // admission ceilings, so the first activation never regrows.
  const bubbleStore = createRenderer(
    device,
    rendererDef({
      label: 'galaxy:bubbleComps',
      pipelines: {},
      resources: {
        buffer: vertexBuffer({
          resizable: true,
          initialBytes:
            (BUBBLE_BUDGET + HII_CAVITY_BUDGET) * BUBBLE_PRESENT_VERTEX_LAYOUT[0].arrayStride,
        }),
      },
    }),
  );
  let bubbleCount = 0;
  const bubbleComps = {
    getBuffer: (): GPUBuffer => ensureBufferBytes(device, bubbleStore.resources.buffer, 0),
    get count(): number {
      return bubbleCount;
    },
  };

  // ---- instance buffers (recreated on setParams) ----
  let starBuf: GPUBuffer | null = null;
  let starCount = 0;
  let dustBuf: GPUBuffer | null = null;
  let dustCount = 0;
  let extras: Extra[] = []; // background galaxies, each GPU-generated in world space
  // What the field renderer is handed for those extras — a new array identity
  // per `setExtras`, which is how its own idempotence check sees the move.
  let fieldExtras: readonly GalaxyFieldExtra[] = [];
  // Cached alongside the sprite buffers so a tuning change rebuilds without a
  // regenerate. A tuning change arriving before any `setParams` just updates
  // `fieldTuning`; that first `setParams` reads it.
  let fieldGeometry: GalaxyDescription | null = null;
  let fieldTuning: GalaxyFieldTuning = DEFAULT_GALAXY_FIELD_TUNING;
  // What `setParams` was last handed — only `seed` still comes off it; dust
  // and starFormation moved onto `fieldTuning` (scene-wide, not per-galaxy).
  let lastParams: GalaxyParams | null = null;
  const currentSeed = (): number => normalizeGenerationSeed(lastParams?.shared.seed);
  // The seeding debug view's own global mean, cached at the ismMap readback
  // landing — never per frame, and never reset back to 0 on a grid move: the
  // `ismMapSeedingView` getter gates on `ismMapData()` being non-null
  // instead, so a stale value sitting here between a drop and the next landing
  // is simply never read.
  let ismMapGlobalMeanDust = 0;

  /**
   * The seeding debug view's density means, off the SAME extractor
   * (`ismMapRingMeans(map, texel => texel.dust)`) placement's own GPU CDF
   * shapes by, so the view can't drift from what the shader reads. No ambient
   * subtraction: the pedestal is seeded `ambient * gasProfile(r)` and advected
   * by the generator, so it is itself structure the CDF places into. The CPU
   * `writeRingMeans` fallback is for the NON-fluid path only — the fluid one
   * already dispatched `ringReduce` straight off `ismMapTex`, and without the
   * gate a disabled generator's cleared map would leave `ringMeansBuffer`
   * holding a stale array from whenever the fluid generator last ran.
   */
  function recomputeIsmMapSeedingMeans(map: GalaxyIsmMap): void {
    const ringMeans = ismMapRingMeans(map, (texel) => texel.dust);
    ismMapGlobalMeanDust = arrayMean(ringMeans);
    if (fieldTuning.ismMap.generator !== 'fluid') {
      deps.writeRingMeans(ringMeans);
    }
  }

  /**
   * rebuildBubblePlacements — the SF-event catalog's own bubble/cavity
   * placements, packed into `bubbleComps` for the debug overlay. A SECOND,
   * independent star-formation model: both builders read the SAME
   * `sfEventCatalog.ts` events the ISM-map generator never sees, which is what
   * makes the two comparable side by side. Central galaxy only.
   *
   * Ungated: `bubblePlacements` owns whether this is worth running.
   */
  function rebuildBubblePlacements(): void {
    const relics = fieldGeometry
      ? buildDustBubblePlacements(
          fieldGeometry,
          fieldTuning.dust,
          fieldTuning.starFormation,
          fieldTuning,
          currentSeed(),
        )
      : [];
    const cavities = fieldGeometry
      ? buildHiiCavityPlacements(
          fieldGeometry,
          fieldTuning.dust,
          fieldTuning.starFormation,
          fieldTuning,
          currentSeed(),
        )
      : [];
    const { count, ...columns } = packBubbleInstances(relics, cavities);
    bubbleCount = count;
    const layout = BUBBLE_PRESENT_VERTEX_LAYOUT[0];
    const bubbleBuffer = ensureBufferBytes(
      device,
      bubbleStore.resources.buffer,
      count * layout.arrayStride,
    );
    if (count > 0) writeVertices(device, bubbleBuffer, layout, columns, count);
  }

  /** Nothing here is worth building while the overlay nobody is looking at is off. */
  const bubblePlacements = createKeyedRebuild({
    wanted: () => viewIntensity('bubble') > 0,
    build: rebuildBubblePlacements,
  });

  /**
   * setParams — regenerate the central galaxy; the engine hands the new
   * geometry to the field host on its next frame.
   *
   * Exactly one `writeBuffer`, one encoder and one `submit`, for a buffer
   * nothing else touches concurrently — so queue submission order alone makes
   * this safe, and is also why the promise can resolve at `submit` with no
   * `mapAsync` wait.
   */
  async function setParams(p: GalaxyParams): Promise<void> {
    lastParams = p;
    const enc = device.createCommandEncoder({ label: 'galaxy:generate' });
    if (starBuf) starBuf.destroy();
    if (dustBuf) dustBuf.destroy();
    const generated = generateGalaxy({
      device,
      pipelines: genPipelines,
      params: p,
      spec: null,
      ubo: genUbo,
      encoder: enc,
    });
    starBuf = generated.starBuf;
    starCount = generated.starCount;
    dustBuf = generated.dustBuf;
    dustCount = generated.dustCount;

    fieldGeometry = generated.geometry;
    bubblePlacements.invalidate();

    device.queue.submit([enc.finish()]);
    deps.onStats?.({ stars: generated.plannedStars, dust: generated.dustCount });
  }

  // Rebuilds from CACHED geometry rather than dispatching a regenerate: every
  // mixture is a pure function of geometry + tuning, so a slider drag is
  // CPU-only work the next frame's header pack picks up.
  //
  // Only the bubble overlay's own gate is decided here — the field host's
  // renderer owns the per-section identity checks for everything IT rebuilds. The three
  // sections tested below are the ones `buildSfEventCatalog` reads, and `arms`
  // enters through `widthScale` alone (`armCrossSigma`), never the ridge/cloud
  // knobs, so a whole-section check would rebuild the overlay on an arm-cloud
  // drag that cannot change its output.
  function setFieldTuning(patch: Partial<GalaxyFieldTuning>): void {
    const prev = fieldTuning;
    fieldTuning = { ...fieldTuning, ...patch };
    if (
      prev.arms.widthScale !== fieldTuning.arms.widthScale ||
      prev.starFormation !== fieldTuning.starFormation ||
      prev.hii !== fieldTuning.hii
    ) {
      bubblePlacements.invalidate();
    }
  }

  /** Torn down from two places — `setExtras` replacing the list, and `destroy`. */
  function destroyExtras(list: readonly Extra[]): void {
    for (const e of list) {
      e.starBuf.destroy();
      e.dustBuf?.destroy();
      e.ubo.destroy();
    }
  }

  // Replace the set of background galaxies. Each runs the same `generateGalaxy`
  // the central one does, differing only in the `spec` it passes: the transform
  // + size scale ride that spec into the UBO's extra lanes, so the compute
  // passes emit records already placed in the scene. ONE shared encoder,
  // submitted once, and the whole body is synchronous up to that submit — so
  // replacing the extras is atomic per call and needs no interleaving guard.
  // The `async` signature is kept only because `GalaxyEngineHandle` declares it.
  async function setExtras(specs: readonly ExtraGalaxySpec[]): Promise<void> {
    destroyExtras(extras);
    extras = [];

    const enc = device.createCommandEncoder({ label: 'galaxy:generateExtras' });
    for (const spec of specs) {
      // Its own UBO, retained with the buffers it produced — one shared buffer
      // can't serve N extras in one submit (see `genUbo`'s declaration).
      const ubo = device.createBuffer({
        label: 'galaxy:extraGenUbo',
        size: GENERATION_UNIFORMS.size,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      const generated = generateGalaxy({
        device,
        pipelines: genPipelines,
        params: spec.params,
        spec,
        ubo,
        encoder: enc,
      });

      // The mixtures land in world space through the SAME rigid transform
      // `applyExtraTransform` bakes into the sprites (see
      // `transformGalaxyFieldComponent`'s header), so the two representations
      // of this background galaxy register with each other.
      const transform: Pick<ExtraGalaxySpec, 'pos' | 'scale' | 'rotY' | 'tiltX'> = {
        pos: spec.pos,
        scale: spec.scale,
        rotY: spec.rotY,
        tiltX: spec.tiltX,
      };
      extras.push({
        starBuf: generated.starBuf,
        starCount: generated.starCount,
        dustBuf: generated.dustBuf,
        dustCount: generated.dustCount,
        ubo,
        fieldGeometry: generated.geometry,
        transform,
      });
    }
    device.queue.submit([enc.finish()]);
    fieldExtras = extras.map((e) => ({ geometry: e.fieldGeometry, transform: e.transform }));
  }

  return {
    setParams,
    setFieldTuning,
    setExtras,

    ensureFresh: (): { readonly bubblesLive: boolean } => ({
      bubblesLive: bubblePlacements.ensureFresh(),
    }),

    /** The seeding view's means; the host already holds the landed map for `invMeanNorm`. */
    noteIsmMapLanded(): void {
      const map = deps.ismMapData();
      if (map) recomputeIsmMapSeedingMeans(map);
    },

    /**
     * The same, for the CPU copy of `orientationTex` — diagnostics-only (the
     * coherence stat); dust placement reads `orientationTex` on the GPU
     * directly.
     */
    noteOrientationRebuilt(grid: GalaxyIsmMapGridRadius): void {
      void deps.readOrientation(grid).then((orientation) => {
        if (!orientation) return;
        // Folded in once here, at the one point a fresh grid exists — not per
        // frame or per dust build.
        const stats = orientationCoherenceStats(orientation.data);
        deps.onOrientationDiagnostics?.({
          generation: ++orientationGeneration,
          meanCoherence: stats.mean,
          maxCoherence: stats.max,
        });
      });
    },

    get starCount(): number {
      return starCount;
    },
    get geometry(): GalaxyDescription | null {
      return fieldGeometry;
    },
    get fieldExtras(): readonly GalaxyFieldExtra[] {
      return fieldExtras;
    },
    get fieldTuning(): GalaxyFieldTuning {
      return fieldTuning;
    },
    get seed(): number {
      return currentSeed();
    },
    bubbleComps,
    get ismMapSeedingView(): IsmMapSeedingLanes {
      // Gated on the LIVE readback, not the cached mean: a grid move can null
      // `ismMapData` while the mean above still holds the previous grid's
      // number, and reading it here would flash a stale view for one frame
      // instead of going dark.
      if (!deps.ismMapData() || ismMapGlobalMeanDust <= 0) {
        return { weight: 0, cap: 0, globalMean: 0 };
      }
      return {
        weight: render.ismMapSeedingViewWeight,
        globalMean: ismMapGlobalMeanDust,
        // `?? 0`: the same preset-gap guard the CDF rescan's own `ringCap`
        // read applies to this exact field — 0 ("uncapped") is that field's
        // own inert default, not a value this getter invents.
        cap: fieldTuning.dust.cloud.dustPlacementCap ?? 0,
      };
    },

    starInstances(): InstanceDraw[] {
      const list: InstanceDraw[] = [];
      if (starBuf) list.push({ buf: starBuf, count: starCount });
      for (const e of extras) list.push({ buf: e.starBuf, count: e.starCount });
      return list;
    },

    dustInstances(): InstanceDraw[] {
      const list: InstanceDraw[] = [];
      if (dustBuf) list.push({ buf: dustBuf, count: dustCount });
      for (const e of extras) {
        if (e.dustBuf) list.push({ buf: e.dustBuf, count: e.dustCount });
      }
      return list;
    },

    destroy(): void {
      // `starBuf`/`dustBuf` are read HERE rather than captured at allocation:
      // `setParams` replaces both on every regeneration, so a captured
      // reference is one the reassignment already destroyed.
      destroyExtras(extras);
      starBuf?.destroy();
      dustBuf?.destroy();
      destroyRenderer(bubbleStore);
      genUbo.destroy();
    },
  };
}
