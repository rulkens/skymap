import type { ScalarFieldPaletteId } from '../../../shared/src/@types/data/volume/ScalarFieldPaletteId';
import type { Vec3 } from '../../../shared/src/@types/math/Vec3';
import type { RendererId } from './RendererId';

/**
 * ViewSlice — the renderer choice, the galaxy overlay and the tool-local orbit
 * camera (the trace pass consumes camera + raymarch params via its own narrow
 * options type, not this one directly — Viewport maps between the two).
 * Preview export is `raymarch.previewPacked` below, not a renderer: it swaps
 * the raymarch's own data source rather than adding a draw, so its control
 * lives in the raymarch's rows.
 */
export type ViewSlice = {
  /**
   * A mode picker: exactly one renderer draws the field. The path tracer is
   * never the default — worst case is bounces×512 tracking steps per pixel.
   */
  readonly renderer: RendererId;
  /** The catalog dots, added on top of whichever renderer is chosen. */
  readonly showGalaxies: boolean;
  readonly galaxies: {
    readonly intensity: number;
    /** Screen-space dot radius; galaxyPoints.wesl's `radiusPx`. */
    readonly pointSizePx: number;
  };
  readonly agents: {
    /** Brightness multiplier on the resolved splat, splatBlit.wesl's `intensity`. */
    readonly intensity: number;
    /** Per-agent footprint side in pixels, splatTransform.wesl's `pointSizePx`. */
    readonly pointSizePx: number;
  };
  /** Viewport's rAF-loop EMA, throttled to the store at most every 500ms; 0 = not measured yet. */
  readonly fps: number;
  /**
   * Integer 1-30: the most draws per second a running sim's landed steps get. A draw
   * costs about as much as a sim step, so a lower cap buys steps/s. Only landed steps
   * wait on it; camera input and every other dirty frame still draw at once.
   */
  readonly drawsPerSecond: number;
  /**
   * Set once by `watchSceneSaga`'s device-lost watcher (a real loss, never the
   * intentional-`destroy()` case) and never cleared — the frame driver reads it
   * to stop the rAF loop instead of drawing onto a dead device, and
   * `DeviceLostToast` offers the only way back: a page reload.
   */
  readonly deviceLost: boolean;
  readonly camera: {
    readonly yaw: number;
    readonly pitch: number;
    readonly distance: number;
    /**
     * Orbit target in absolute world Mpc — deliberately NOT box-relative, so
     * dragging the Selection centre sliders doesn't drag the camera with it.
     * Right/middle-drag pan writes here directly.
     */
    readonly targetMpc: Vec3;
  };
  readonly raymarch: {
    readonly opticalThickness: number;
    readonly paletteId: ScalarFieldPaletteId;
    readonly trimDensity: number;
    readonly sampleWeight: number;
    readonly stepVoxels: number;
    /**
     * Composite the march as pure emission instead of front-to-back 'over'.
     * Defaults on: per-slab alpha goes opaque a few voxels in and buries the
     * interior otherwise.
     */
    readonly additive: boolean;
    /**
     * Integer 1-8, default 3 (main-app volume-row parity — renderTargets.ts's
     * `scale: 3`). 1 marches full-resolution; >1 marches into a
     * `floor(size/divisor)` offscreen target and bilinear-upsamples it in.
     * Fragment cost falls with the square of the divisor.
     */
    readonly divisor: number;
    /**
     * On demand, never per frame: true marches the packed export cube (the
     * real `packLogTraceVoxels`, same call as the `.scfd` leg) instead of the
     * live trace buffer — a structure check, not a brightness match (packed
     * values are log-transfer). `watchPreviewPackedSaga` owns every write.
     */
    readonly previewPacked: boolean;
    /**
     * The `sim.stepCount` at the moment `previewPacked`'s pack landed, or
     * `null` while nothing is packed — `previewPackedAtStep === sim.stepCount`
     * is whether the packed cube is still fresh enough to draw.
     */
    readonly previewPackedAtStep: number | null;
  };
  /**
   * The volumetric path tracer's own knobs — field names match `VolpathParams`
   * (volpathPass.ts) verbatim so a slice snapshot passes straight to `draw()`
   * with no remapping. `trimDensity`/`sampleWeight` duplicate the raymarch's
   * own pair rather than sharing them: both must agree on the
   * trace→density transfer, but are independently tunable here.
   */
  readonly pathTracer: {
    /**
     * Emission palette — its own copy, not `raymarch.paletteId`, same reasoning
     * as the trim/sampleWeight pair above. Unlike its siblings this is a pass
     * CONSTRUCTION input (the LUT is baked into the pass's bind group), so
     * `watchPaletteSaga` re-attaches the pass when it moves rather than
     * writing a uniform.
     */
    readonly paletteId: ScalarFieldPaletteId;
    readonly sigmaT: number;
    readonly albedo: number;
    readonly sigmaE: number;
    /** Henyey-Greenstein mean cosine, UNSIGNED 0..0.99 — see volpathPass.ts's MAX_ANISOTROPY. */
    readonly anisotropy: number;
    readonly ambientTrace: number;
    readonly bounces: number;
    readonly traceMax: number;
    readonly exposure: number;
    readonly compressive: boolean;
    readonly trimDensity: number;
    readonly sampleWeight: number;
    /**
     * Integer 1-4, default 2 — sibling to `raymarch.divisor`: the accumulator
     * sizes to `floor(size/divisor)` and the resolve bilinear-upsamples it in.
     * The EFFECTIVE divisor drawn each frame also boosts to 4 while the camera
     * moves (`effectiveVolpathDivisor.ts`) — this field is always the user's
     * own setting, never the boosted value.
     */
    readonly divisor: number;
    /**
     * Once the progressive accumulator reaches this many samples,
     * `frameNeedsRender.ts` stops forcing a render on its own — Monte Carlo
     * noise falls as 1/sqrt(N), and 512 samples reads as converged at the
     * tool's default divisor. Excluded from `volpathKeyFor`: raising it
     * RESUMES accumulation, lowering it just goes clean, neither resets it.
     */
    readonly sampleCap: number;
  };
};
