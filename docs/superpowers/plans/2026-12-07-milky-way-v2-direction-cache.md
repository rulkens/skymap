# Milky Way v2 field: a direction cache around the eye

Proposed file: `docs/superpowers/plans/2026-12-07-milky-way-v2-direction-cache.md`. All paths are relative to `/Users/rulkens/Development/js/skymap/.claude/worktrees/optimize-milky-way-v2`. I read the working tree, including Task 2's uncommitted shader edits. Nothing was run or measured; every number below is derived from the perf plan's tables or the code, and guesses are marked **G1..G10**.

## Goal

When the eye is static in galaxy units, the dust map, the smooth field and the DIG come from three cube maps built once per eye position. A cache-hit frame should cost about 0.8-1.5 ms at the in-disc and Sun poses (11.6-14.9 ms today), for every view of the frame and under any rotation. While the eye translates, the direct path draws exactly as today.

## Where I depart from your direction

1. **The dust map must be cached too.** Shells (and young, where drawn) read the dust transmit in screen space (`dustAttenuation.wesl`, `dustUv = fragPos / counts2.zw`). With only field and DIG cached, the dust splat (0.8-2.25 ms at the disc poses) stays on every frame and 2 ms is out of reach.
2. **Resample into the existing reduced targets, not one full-resolution cube composite.** The dust cube needs a "cube to live target" pass anyway. The same pass fills the live `field` and `dig` targets, so `plan.composites`, `encodeFieldComposites`, `milkyWayFieldPass.ts`, the workbench scene pass, timing slots and knock-outs do not change. The 4-tap upsample stays in both paths, which helps softness parity. It costs about one full-screen composite (about 0.2 ms, G1) more than a merged composite; that stays the second-wave "merged composites" item.
3. **The cache owns its cubes.** `fieldTargetRows.ts` and `createGalaxyRenderTargets.ts` do not change: the cubes follow the key, not the canvas, and are shared by all views.
4. **Serve only when all six faces are built** in v1. Faces still build nearest-to-view first. Partial serving needs an exact cone-versus-frustum coverage test whose failure is a black sliver; it would save about 0.15 s per stop.

## Per-tier decision

| tier | cached | why (baseline ms: in-disc / sun-centre) |
| --- | --- | --- |
| dustMap (tau, 4 lanes) | yes, cube | 1.80 / 2.25; every direct emission tier reads it |
| field | yes, cube | 5.51 / 6.08; smooth, lowest resolution |
| dig | yes, own cube | 0.51 / 0.76 is a quarter of a 2 ms budget; softest tier |
| shells | direct | 0-0.08 ms; a full-resolution cube would be about 466 MB |
| young | direct | not drawn near the disc (Task 2b); a divisor-2 cube would be about 117 MB and its grain is footprint-limited |
| extras (tool) | direct | full resolution, tool only; extras' smooth emission rides the field pass and is cached with it |

Implication: the cache reaches the target only where young is not drawn. At overview, edge-on and close a hit still costs young plus its composite (about 2.0-4.3 ms), and those are flight poses where the eye moves anyway. Young stays lever E/C's problem.

## Answers to the seven questions

**1. Basis or target-size dependence.**

| site | seam between faces | differs from direct | smallest fix |
| --- | --- | --- | --- |
| Edge-on gate, `dustMap/fragment.wesl` (`abs(uniforms.camFwd.y)`) | yes: ±Y faces give 1, side faces give 0 | yes | use `abs(rayDir.y)`; changes the direct look slightly, owner signs off (Task 1) |
| `pxWorld` in `dustNoiseWeighted` and the S4 breakup (`frustum`, `counts2.y`) | no: one value for all faces | only if the face texel angle differs from the live one | size the face so it matches: `N = ceil(H_tier / tanHalfV)`; no shader change |
| `pxWorld` in `starGrain.wesl` (`counts2.w`) | n/a | n/a | young is not cached |
| HII near fade (`hiiSplat/vertex.wesl`, `length(rel)`) | no | no | none; eye and component only |
| Quad maths (`splatSilhouette.wesl`: culls, fullscreen fallback) | no | no | none; coverage only, the quad is conservative against the fragment cut (max sigma bounds the 4.5 ellipsoid) |
| Quad cap `perf.x` and `quadCapFeather` | yes | yes | NDC-sized; the planner declines the cache while `hiiQuadCap !== 0` (default 0) |
| `dustUv = fragPos / counts2.zw`, transmit `textureLoad` | no | no | the face gets face-sized dust targets; linear taps stay inside a face while the dust face is finer than the emission face (true at divisors 5 vs 6 and 4) |
| `dustSlices`, `starGrainFeatureScale` | no | no | from the eye distance only; slice edges are along the normalised ray |
| Exposure `eye.w`, `debugView.w` | no | no | faces pack exposure 1 (with the gauge) and neutral debug lanes; the resample multiplies by live exposure × `galaxyWeight` |
| Face basis handedness | n/a | n/a | cube faces are mirrored (right × up = +fwd); safe, no field pipeline sets `cullMode` |
| Perf-plan Task 4 adaptive cut (uses exposure in `peak`) | no | at knob above 1 | hand to that implementer: the floor must hold at the largest knob, since faces bake at knob 1 |

**2. Resolution, memory, zoom, format.** `N_tier = ceil(liveTarget.height / tanHalfV)` with `tanHalfV = (tanUp - tanDown) / 2`, the maximum over views, capped at 1536. This equals the live texel angle at the view centre and is finer elsewhere.

| host | field N | dust N | dig N | cubes | scratch while building |
| --- | --- | --- | --- | --- | --- |
| workbench driver, 2800×1800, 45° | 725 | 870 | 1087 | 118 MB | 18 MB |
| app, 1800 px high, 60° | 520 | 624 | 780 | 61 MB | 9 MB |
| app, 2160 px high, 60° | 624 | 749 | 936 | 88 MB | 13 MB |

- Zoom: N grows as `1 / tan(fov/2)`. A fov or size change is a key change: direct while it moves, rebuild once still. Over the cap (app at 1800 px: below about 33° vertical) the cache declines and the frame is direct.
- Memory lever: DIG at the field's N saves 17-29 MB if the diff passes (G2).
- Format: `rgba16float` is needed. Faces are additive sums of thousands of splats; `rg11b10ufloat` (6/5-bit mantissa, optional renderable feature) rounds every add, and tau needs four unbounded lanes. A 4-byte storage copy of the two emission cubes is possible later but risks 1.5-3% banding in smooth gradients (G3).

**3. Header buffers.** `createGalaxyFieldRenderer.encode` writes five header buffers (field, hii, three tiers) with `queue.writeBuffer`. Every write before a submit applies to all passes in it, so the last writer wins.
- Today this is safe only because each view is its own submit (`milkyWayFieldCompute.ts` header; `renderFrame.ts:127-160`).
- A face recorded into the live encoder would silently get the live camera. So a face step uses its own encoder and its own `queue.submit`, issued from `host.plan` before any view encodes. The ISM stages already submit from there (seven sites in `galaxyFieldStages.ts`).
- Submits per frame go from 1 to 2 while building, and stay 1 on a hit.
- `docs/RENDERER.md:66` reads as if write/submit order is not preserved. The app already relies on it; the diff test would expose a face drawn with the live camera (G4).
- `createFieldPipelines.sync` holds one bind-group set, so it rebuilds twice per build frame. Accepted.

**4. Where it plugs in.** A new `field/cache/` module is owned by `createGalaxyFieldHost`. `FieldFramePlan` gains `fromCache`. `host.plan` takes the frame's views; `host.encode` keeps its signature. App: only `frame.ts` and one settings boolean change. Workbench: the `host.plan` call, one render setting, a HUD readout. The Layer contract, `ReconcileEffects` and `SagaContext` are untouched.

**5. Transition.** Brightness cannot step: both paths evaluate the same closed form, only at other sample points. Softness differs by one near-1:1 bilinear resample. Acceptance test is below.

**6. Measuring.** Driver modes are in Task 4. The current driver settles 200 steps at a static pose, so with the cache on it would report hit cost as "total". Its `BASE` must pin `fieldCache: false`.

**7. 2D padded-frustum cache with rotation reprojection.** It builds in about 1.7 direct frames and holds 10-20 MB. But it rebuilds on every turn past the pad (about 10°), so it saves nothing while the user looks around or orbits a body, which is the case this exists for. The dome needs one per face (that is a cube), and resolution stretches under reprojection. Keep the cube.

## Validity key and tolerance

- Key: build eye (f64, galaxy frame), the three face sizes, a content revision (stage runs so far), and the packed field and dig headers of the +X face at exposure 1. Any header lane added later joins the key by itself. No basis, no exposure.
- Tolerance: `FIELD_CACHE_EYE_TOLERANCE = 5e-6` model units (about 0.008 pc, 1700 AU).
  - Derivation: parallax `delta / d` under a quarter cache texel (`2 / N`) for the nearest structure showing texel-scale detail, taken as `d = sigma_min`. `sigma_min` is about 15 pc = 0.009 units: `sizeFloorPc` 30 over `sqrt(4.3)`, and the pole ratio 0.5 (G5). N is 870. One unit is 1.67 kpc.
  - For scale: the f32 header eye at the Sun's radius steps by 4.8e-7 units (about 160 AU), so the direct path cannot see finer motion either.
  - It is a workbench slider; the owner finds the largest value with no visible pop.
- A build starts after the candidate key holds for `FIELD_CACHE_SETTLE_FRAMES = 8` (G6).

## Ground preparation

Three small moves, each inside Task 2 or 3:
- `StageGraph.run` returns how many stages ran.
- `src/data/rendering/cubeFaceBases.ts` exports its forward and up tables.
- The renderer's header packing becomes callable without encoding.

## Module and file map

New, under `src/layers/milkyWay/field/cache/`:
- `@types/`: `FieldCacheTier.d.ts`, `FieldCacheStep.d.ts`, `FieldCacheKey.d.ts`, `FieldCacheState.d.ts`, `FieldCacheAdvance.d.ts`, `FieldCacheStatus.d.ts`, `FieldDirectionCache.d.ts`, `FieldDirectionCacheDeps.d.ts`
- `data/`: `fieldCacheTiers.ts`, `fieldCacheEyeTolerance.ts`, `fieldCacheSettleFrames.ts`, `fieldCacheMaxFace.ts`
- `utils/`: `cubeFaceView.ts`, `fieldCacheFaceSize.ts`, `fieldCacheSteps.ts`, `stepFieldCacheState.ts` (tests under `tests/layers/milkyWay/field/cache/utils/`)
- `subsystems/createFieldDirectionCache.ts`, `render/packCacheResampleUniforms.ts`
- `src/layers/milkyWay/field/host/@types/FieldPlanInput.d.ts`
- `src/services/gpu/shaders/milkyWay/field/cacheResample/{io,vertex,fragment}.wesl`

New in the tool: `tools/galaxy-renderer/src/engine/camera/utils/eyeFixedPose.ts` (+ test), `tools/galaxy-renderer/perf/fieldCacheSeamPoses.ts`.

Touched:
- `field/@types/FieldFramePlan.d.ts`, `host/utils/planFieldFrame.ts` (+ test), `host/@types/GalaxyFieldHost.d.ts`, `host/@types/GalaxyFieldHostDebug.d.ts`, `host/subsystems/createGalaxyFieldHost.ts`
- `render/createGalaxyFieldRenderer.ts`, `@types/GalaxyFieldRenderer.d.ts`
- `src/services/gpu/lib/createStageGraph.ts`, `src/@types/gpu/StageGraph.d.ts`, `src/data/rendering/cubeFaceBases.ts`
- `dustMap/fragment.wesl`
- Tool: `createGalaxyEngine.ts`, `RenderSettings.d.ts` and its defaults, `createOrbitCameraInput.ts`, `GalaxyEngineHandle.d.ts`, the Hud and Viewport, `perf/measureFieldPerf.ts`, `README.md`
- App: `src/layers/milkyWay/frame.ts`, `@types/MilkyWayFieldTuning.d.ts` and its defaults, `docs/RENDERER.md:30`, `field/README.md`

## Contract

```ts
type FieldCacheTier = 'dustMap' | 'field' | 'dig'; // FIELD_CACHE_TIERS, in build order
type FieldCacheSpan = { readonly from: number; readonly to: number }; // fractions of a tier's instance list (Task 4b)
type FieldCacheStep = { readonly face: CubeFace; readonly tier: FieldCacheTier; readonly span: FieldCacheSpan };
type FieldCacheKey = {
  readonly eye: Vec3;
  readonly faceSizes: Readonly<Record<FieldCacheTier, number>>;
  readonly contentRevision: number;
  readonly headers: Float32Array; // 2 × FIELD_HEADER_FLOATS: field, then dig
};
type FieldCacheState = {
  readonly key: FieldCacheKey | null; // what the cubes hold or are being built for
  readonly built: number;             // steps done; steps.length means served
  readonly candidate: FieldCacheKey | null;
  readonly stillFrames: number;
};
type FieldCacheAdvance = {
  readonly state: FieldCacheState;
  readonly build: FieldCacheStep | null;
  readonly served: boolean;
  readonly reallocate: boolean;
  readonly wake: FieldCacheWake; // Task 5
};
// Task 5. none: off, declined or serving. restarted: the wanted key is new this frame.
// converging: the key has held, the cubes are settling or building.
type FieldCacheWake = 'none' | 'restarted' | 'converging';

cubeFaceView(face: CubeFace, eye: Vec3): FieldView; // 90° square, WebGPU cube convention
fieldCacheFaceSize(targetHeightPx: number, views: readonly FieldView[]): number | null; // null over the cap
fieldCacheSteps(
  encodes: readonly FieldTargetId[],
  views: readonly FieldView[],
  spanEnds: Readonly<Record<FieldCacheTier, readonly number[]>>, // FIELD_CACHE_SPAN_ENDS
): readonly FieldCacheStep[];
fieldSpanRange(range: FieldInstanceRange, span: FieldCacheSpan): FieldInstanceRange; // { first, count }
stepFieldCacheState(
  state: FieldCacheState,
  input: { readonly wanted: FieldCacheKey | null; readonly steps: readonly FieldCacheStep[]; readonly tolerance: number },
): FieldCacheAdvance; // wanted null = forced direct

type FieldFramePlan = {
  readonly encodes: readonly FieldTargetId[]; // pass order: the fromCache tiers first (Task 5)
  readonly composites: readonly FieldTargetId[]; // FIELD_TARGET_IDS order
  /** The members of `encodes` filled from the cache this frame in place of their splat pass. */
  readonly fromCache: readonly FieldCacheTier[];
};
type FieldPlanInput = {
  readonly views: readonly FieldView[]; // views[0] is the anchor: its eye plans the young tier's disc fade (Tasks 4c, 5)
} & (
  | { readonly direct: true }
  | {
      readonly direct: false;
      readonly targets: GalaxyFieldRenderTargets; // sizes only
      readonly exposure: number; // the largest exposure encode() gets for any view this frame (Task 6)
      readonly eyeTolerance?: number;
    }
);
// Task 6. Null at a gain that shows nothing; else neutral debug lanes, weight 1 and cutFloor / (the gain's octave).
// fieldCacheFaceRender(render: FieldHostTuning['render'], gain: number): FieldHostTuning['render'] | null
type FieldPlanResult = { readonly plan: FieldFramePlan; readonly cacheWake: FieldCacheWake }; // Task 5
// planFieldFrame(segments, targetIds, youngFade: number, served: boolean): FieldFramePlan  (Task 4c)
// GalaxyFieldHost: plan(input: FieldPlanInput): FieldPlanResult  (once per frame; may submit one build step)
// GalaxyFieldRenderer: writeHeaderKey(targets, frame, out: Float32Array): void;  readonly contentRevision: number
// GalaxyFieldRenderer: encode(encoder, plan, targets, frame, span?: FieldCacheSpan)  (Task 4b)
// StageGraph: run(phase, ctx): number
```

- `fieldCacheSteps` is face-major: per face dustMap, field, dig. The scratch transmit holds the face under construction, so no other face's dust step may come between. Faces order by the largest `dot(faceForward, view.fwd)`. Tiers absent from `encodes` (no `hii:dig` segment) are skipped.
- Task 4b: a face-tier is several steps, one per span of the tier's instance list, in list order. The span at 0 clears the face, later ones load it, and the dust transmit runs with the span that ends at 1. The blend is additive, so the face is what one pass leaves.
- Face targets: `dustMap` is the tau cube's face layer, `dustTransmit` the scratch three-layer array, `field` and `dig` their cubes' face layers. `shells` and `young` alias the dig face; no face plan encodes them.
- The scratch array exists only while building.
- Resample uniforms, 80 bytes, one buffer per tier, written per view (same per-view-submit rule as the headers):

| offset | field |
| --- | --- |
| 0 | camRight (vec4) |
| 16 | camUp |
| 32 | camFwd |
| 48 | frustum (tanLeft, tanRight, tanDown, tanUp) |
| 64 | gain (x; dust 1, emission = live exposure × alpha × galaxyWeight) |

- Fragment: `textureSampleLevel(cube, linearSampler, cameraRayFromUv(...), 0.0) * gain.x`. One pipeline (both formats are `rgba16float`), three bind groups.

## Tasks

Start after perf-plan Tasks 2 and 2b are committed: they touch `dustMap/fragment.wesl`, `planFieldFrame.ts` and the host.

### Task 1: per-ray edge-on gate (`review: yes`)

**Files:** `src/services/gpu/shaders/milkyWay/field/dustMap/fragment.wesl`

- [x] Replace `abs(uniforms.camFwd.y)` with `abs(rayDir.y)` and rewrite the comment above `EDGE_ON_START`.
- [ ] Perf gate before and after, shots of the seven poses, owner sign-off per pose. No test: a look change.
  - Shots taken; sign-off open. Two page loads of the same code differ more than before against after does (see Results), so the shots cannot show the change.

### Task 2: the pure half

**Files:** the `cache/@types`, `cache/data` and `cache/utils` files above, `FieldFramePlan.d.ts`, `planFieldFrame.ts`, `createStageGraph.ts`, `StageGraph.d.ts`, `cubeFaceBases.ts`, and their tests

- [x] Test `cubeFaceView matches the WebGPU cube lookup on all six faces`: the ray through NDC (x, y) has the face's major axis and (sc, tc) = (x, -y).
- [x] Test `fieldCacheFaceSize matches the live texel angle`: 300 px at 45° gives 725, at 60° gives 520, null over the cap.
- [x] Test `stepFieldCacheState builds every step in order, one per call, then serves`.
- [x] Test `stepFieldCacheState neither builds nor serves while the eye moves more than the tolerance per frame`.
- [x] Test `stepFieldCacheState starts over when the revision, a face size or a header lane moves, and keeps serving inside the tolerance`.
- [x] Test `planFieldFrame lists the cached tiers it encodes, and none when not served`.
- [x] `planFieldFrame` gains `served: boolean`. Nothing reads `fromCache` yet.

### Task 3: the cache in the workbench (`review: yes`)

**Files:** `cacheResample/*.wesl`, `createFieldDirectionCache.ts`, `packCacheResampleUniforms.ts`, `FieldPlanInput.d.ts`, `GalaxyFieldHost.d.ts`, `GalaxyFieldHostDebug.d.ts`, `createGalaxyFieldHost.ts`, `createGalaxyFieldRenderer.ts`, `GalaxyFieldRenderer.d.ts`, tool `createGalaxyEngine.ts`, `RenderSettings.d.ts` and defaults, the Hud

- Renderer `encode`: for a `fromCache` id skip the splat. Under `dustMap` still run the transmit and dust-view passes.
- Host `encode`: resamples first, then `renderer.encode`.
- Host `plan`: `wanted` is null when `direct`, when `hiiQuadCap !== 0`, when a face size is null, or when a view's eye is beyond the tolerance of `views[0]`'s.
- Tool: `render.fieldCache` (default on), `host.plan({ views: [frameView.camera], targets, direct: !render.fieldCache })`, HUD line with phase and steps built.
- [x] `npm run galaxy-renderer:probe` reports no GPU errors with the cache on.
- [x] At the `sun-centre` link the HUD reaches ready and the picture matches cache off by eye. The measured check is Task 4.

### Task 4: measure it and feel it

**Files:** `tools/galaxy-renderer/perf/measureFieldPerf.ts`, `fieldCacheSeamPoses.ts`, `eyeFixedPose.ts` (+ test), `createOrbitCameraInput.ts`, `GalaxyEngineHandle.d.ts`, the Viewport, `README.md`

```ts
eyeFixedPose(eye: Vec3, az: number, el: number, dist: number): ViewPose; // target = eye - dist * dir(az, el)
// OrbitCameraInput: setLookAround(on: boolean)  pins the damped eye; a drag turns the head
// engine handle: fieldCacheStatus(): FieldCacheStatus
```

- Driver: `BASE` pins `fieldCache: false`. `--mode` adds three runs per pose:
  - `hit`: step until ready, then today's method.
  - `look`: the same, turning 0.01 rad per step through `eyeFixedPose`.
  - `build`: invalidate, then time each of the next 30 frames alone (one step plus sample, minus the sample); report mean and worst.
  - The existing moving variant must equal direct within 0.1 ms with zero build steps.
- `--diff` runs the acceptance test below.
- [x] Test `eyeFixedPose leaves orbitEye at the eye for any az and el`.
- [x] Fill a results table (direct / hit / look / build mean / build worst / submits). A worst build frame above direct + 10 ms is a finding: stop for a ruling on vertical scissor strips.

### Task 4b: no build frame is a hitch

**Files:** `cache/@types/FieldCacheSpan.d.ts`, `FieldInstanceRange.d.ts`, `FieldCacheStep.d.ts`, `cache/data/fieldCacheSpanEnds.ts`, `cache/utils/fieldCacheSteps.ts`, `fieldSpanRange.ts` (+ tests), `render/encodeDustMapPass.ts`, `encodeSplatPass.ts`, `createGalaxyFieldRenderer.ts`, `GalaxyFieldRenderer.d.ts`, the host, the driver

Ruling (owner away, coordinator): split the build steps so that no build frame costs more than direct + 4 ms, within about 1.5 s after the stop.

- [x] Test `fieldCacheSteps covers a face-tier's instance list once, in list order`, face-major as before.
- [x] Test `fieldSpanRange tiles N instances with no gap and no overlap` for counts no span count divides.
- [x] `FIELD_CACHE_SPAN_ENDS` from the measurement; a constant, no knob.
- [x] Driver: a rebuild after a move, five times; a step's cost is its median; frames from stop to ready; the raw worst frame beside the same statistic over direct frames.
- [x] Results below; acceptance diff re-run at the nine poses.

### Task 4c: perf Task 2b under the cache

**Files:** what `68fda128c` touches (cherry-picked from `mw-perf-young-fade`), `FieldPlanInput.d.ts`

- [x] Cherry-pick `68fda128c`; its copy of the perf plan is taken as is.
- [x] Merge by hand: `FieldPlanInput` carries the anchor `eye`, `planFieldFrame(segments, targetIds, youngFade, served)`, and a cube face's lanes get `outerRadius`.
- [x] Typecheck, the same test set, the probe.
- [x] Re-measure direct / hit / build at the seven poses and the diff at the nine. Results below.

### Task 5: the app

**Files:** `src/layers/milkyWay/frame.ts`, `MilkyWayFieldTuning.d.ts` and its defaults row, `MilkyWayTuningSection.tsx`, `FieldPlanInput.d.ts`, `FieldPlanResult.d.ts`, `FieldCacheWake.d.ts`, `stepFieldCacheState.ts`, `planFieldFrame.ts`, `createGalaxyFieldHost.ts`, tool `createGalaxyEngine.ts`, `docs/RENDERER.md`, `field/README.md`

- [x] `settings.milkyWay.field.cache`, default off, not persisted; a "direction cache" check row under "Milky Way field tuning" in the DebugPanel.
- [x] The planner passes every view (`views.map(deriveFieldView)`) and, with the setting on and a view that draws the disc, the live targets. `milkyWayFieldCompute.ts` and `milkyWayFieldPass.ts` do not change. `FieldPlanInput` loses `eye`: `views[0]` is the anchor.
- [x] Render on demand: `plan` returns `cacheWake` beside the plan, read off `stepFieldCacheState`'s advance. The planner votes `awake` while it is not `none` and `loading` while it is `converging`. No Layer contract, `ReconcileEffects` or `SagaContext` change.
- [x] A served plan lists the cached tiers first in `encodes`, so the app's one timing span over the field closes on the last pass that runs.
- [x] Dome mode: five views, one set of cubes, no seam at face joins in the ×16 difference.
- [ ] Recorder (G7): there is no per-frame recording fact, so the recorder is direct only because the setting defaults off and has no URL row. The default cannot flip before the owner rules on such a fact.
- [x] Measured in the app, cache off against on. `npm run perf` cannot select `renderer: 'v2'` or the cache and auto-rotates at every pose, so a scratch driver used the same `?perf` seams and poses.

### Task 6: under main's perf tasks 2-4 (branch `mw-perf-cache-on-main`)

**Files:** the merge of `worktree-optimize-milky-way-v2` (twice: `47ea2f6e8`, then `f1dd1170f` for the 1e-3 floor), `cache/utils/fieldCacheFaceRender.ts`, `FieldPlanInput.d.ts`, `createGalaxyFieldHost.ts`, `frame.ts`, tool `createGalaxyEngine.ts`, `encodeSplatPass.ts`

- [x] Merge, not rebase. Main's task 2b is this branch's cherry-pick: the cache's signatures stay, main's copies go. The perf plan is main's, whole.
- [x] A cube face's cut floor. The adaptive cut drops a component where its column is under `cutFloor` in shown units, and a face is drawn at gain 1 and scaled afterwards. Its header packs `cutFloor / ceiling`, the ceiling being the octave above the largest gain (exposure x galaxy weight) the resample applies this frame. The lane is in the cache key, so a gain that leaves the octave rebuilds; a gain of 0 declines the cache.
- [x] The gain is bounded by its caller: `FieldPlanInput.exposure`. The app's planner passes the setting times the brightest view's alpha (`deriveMilkyWayCloudAlpha`, the call its compute makes); the workbench passes what it encodes with.
- [x] Task 3's exact bound at a cube face: nothing face-specific. The bound is taken in slope space before the frustum enters, and its TS twin sweeps centres in every direction and eyes inside the ellipsoid; `splatCutSq` is the same from every view, so adjacent faces cut a component alike. The seam poses pass.
- [x] The span split holds: the costliest step is at most 1.4 ms over direct. `FIELD_CACHE_SPAN_ENDS` is unchanged.
- [x] The probe's zero-instance warning was the cache's: a build span of a short instance list is empty. `encodeSplatPass` skips the draw, not the pass. Main's probe has no warning, and now neither has this branch.

### Task 7: under main's perf tasks 6 and 7

**Files:** the merge of `f3a6f5023`, `dustMap/fragment.wesl`, `perf/measureFieldAblation.ts`, `perf/fieldCensus.ts`

- [x] Main's task 7 skips the dust detail term's two fetches where the edge-on fade is 0, and reads the fade from `camFwd.y`, one value per frame. Task 1 here reads it from `rayDir.y`. The skip now tests the ray's own fade. Both fetches are `textureSampleLevel` (the noise bands, and the ISM map in `dustDetailMultiplier`), so the per-fragment branch is legal.
- [x] Main's task 6 (the dust quad and fragment stop at the carve's edge) needs nothing for a cube face: `dustCutSq` reads only header lanes a face shares with the view.
- [x] The ablation and census drivers pin the cache off. They hold the camera still, where the workbench's cache is served and none of the passes they price is drawn.

## Acceptance test

`npm run galaxy-renderer:perf -- --diff`: the seven perf poses plus two seam poses from the Sun eye (cube edge at az π/4, el 0.03; cube corner at el 0.6155). Each is grabbed with the cache off, then on once ready, at the largest size `grab` allows (G8), 8-bit after tone map.

- Pass (G9): mean absolute difference at most 0.5/255 per channel, 99.9th percentile at most 3/255, and no line or block visible in the ×16 difference image, which the owner signs off per pose.
- If only softness fails: oversample the field and dig faces by 1.25 before anything else.

## Predicted cost per frame (workbench, 2800×1800)

| state | cost | reasoning |
| --- | --- | --- |
| hit, young not drawn (in-disc, core, Sun poses) | 0.8-1.5 ms | floor 0.14-0.60, three resamples over about 0.6 Mpx (about 0.05), transmit and shells (about 0.1), three composites at about 0.15-0.25 each (G1: baseline residual, not measured) |
| hit, young drawn | 2.0-4.3 ms | the above plus young (0.9-2.8) and its composite |
| building | direct + one step; 18 steps, about 0.4 s after the eye stops | a face is about 3.7× the live target's pixels; step mean about 4 ms, worst about 20 ms (the field face toward the centre at sun-centre); whole cube about 80 ms (G10) |
| eye moving | direct, as today | a key comparison on the CPU |

## Risks

- The worst build frame is a hitch of one or two dropped frames, once per stop (G10). Mitigation is named in Task 4.
- 61-118 MB of cubes. Levers: DIG at the field's size, the cap.
- A slow drift (beyond 1700 AU per 26 frames) never settles and stays direct: no flapping, but no gain.
- "Caching at rest" is listed as refuted in the perf plan. I could not find its write-up; check that its reason does not apply here.
- Task 1 changes the direct look and edits a file with uncommitted Task 2 work.

## Definition of Done

- `field/cache/` exists with the contract above; the app's pass and compute files are unchanged.
- Workbench: the cache toggle, the look-around toggle and the HUD phase work; turning the head at the Sun pose stays at hit cost.
- The driver's results table and the diff table are in the plan, and the owner has signed off each pose.
- Out of scope: partial-coverage serving, scissor strips, a merged cube composite, a 4-byte storage format, caching young or shells.

## Results (workbench prototype, Tasks 1-4)

Workbench driver, 2800×1800, 45°, wall-clock ms per frame, median of three runs per pose, cache off and on in one page session. The machine was shared with other agents: `direct` moved by up to 3 ms between and within sessions.

| pose | direct | hit | hit, young at divisor 64 | look | build mean | build worst | submits hit / build |
| --- | --- | --- | --- | --- | --- | --- | --- |
| overview | 4.35 | 2.81 | | 1.11 | 4.81 | 6.64 | 1 / 2 |
| edge-on | 5.12 | 1.46 | | 0.80 | 5.23 | 7.52 | 1 / 2 |
| close | 6.15 | 3.68 | | 0.88 | 6.90 | 10.85 | 1 / 2 |
| in-disc | 11.54 | 5.71 | 0.85 | 2.67 | 14.25 | 20.93 | 1 / 2 |
| core | 10.37 | 5.35 | 0.84 | 6.81 | 15.18 | 25.45 | 1 / 2 |
| sun-centre | 14.91 | 8.98 | 1.00 | 6.01 | 18.49 | 27.11 | 1 / 2 |
| sun-anticentre | 6.69 | 3.60 | 0.97 | 4.91 | 14.45 | 29.99 | 1 / 2 |

- **Hit.** Built without perf Task 2b, so the young tier is still drawn near the disc and is most of a hit frame. With young knocked out the way the driver does it (one run per pose) a hit costs 0.84-1.00 ms against a floor of 0.55-0.64 (field off): the 0.8-1.5 ms prediction holds once 2b lands.
- **Look** turns 0.01 rad per frame through 2.1 rad, so the view leaves its start; at overview, edge-on and close the galaxy leaves the frame. The cache stayed ready in every run.
- **Build.** 18 steps after 8 still frames, one per frame, about 0.4 s. **Finding:** the worst build frame is above direct + 10 ms at core (+15), sun-centre (+12) and sun-anticentre (+23; 31 ms in the worst run). Needs the ruling on vertical scissor strips.
- **Moving.** No step was ever built while the eye moved. Cost off / on alternated on the same orbit arc: core 10.80 / 10.90, then 14.48 / 12.81 / 13.33 / 13.01 / 13.16 as the session drifted; sun-centre 17.38 / 17.64 / 17.22 / 17.52 / 17.46 once settled. On is within 0.3 ms of off; the plan's 0.1 ms bound is below what this machine resolves. The first measurement of a session reads 2-3 ms low at the disc poses, so `direct` above is, if anything, understated.
- **Memory.** 118.3 MB of cubes (725, 870 and 1087 px faces), 136.4 MB while building (the scratch transmit).

Acceptance diff, cache off against on in one page session, 1800×1800 grab:

| pose | mean /255 | p99.9 /255 | max /255 | pass |
| --- | --- | --- | --- | --- |
| overview | 0.041 | 2 | 9 | yes |
| edge-on | 0.031 | 3 | 12 | yes |
| close | 0.080 | 2 | 10 | yes |
| in-disc | 0.043 | 1 | 3 | yes |
| core | 0.050 | 1 | 1 | yes |
| sun-centre | 0.052 | 1 | 2 | yes |
| sun-anticentre | 0.033 | 1 | 1 | yes |
| seam-edge | 0.051 | 1 | 2 | yes |
| seam-corner | 0.044 | 1 | 1 | yes |

No line or block in any ×16 image; the owner's sign-off per pose is open. Edge-on sits at the percentile bound: its difference follows the dust detail along the disc.

Guesses:

| guess | verdict |
| --- | --- |
| G1 composites about 0.2 ms each | consistent: a hit without young is 0.3-0.45 ms over the floor, three resamples and three composites included |
| G2 DIG at the field's face size | not tried |
| G3 4-byte storage banding | not tried |
| G4 write then submit order holds | held: every diff passes, seam poses included |
| G5 tolerance from sigma_min | not tested; the slider is there for the owner |
| G6 settle 8 frames | works; not tuned |
| G7 recorder flag | none exists; the recorder is direct because the setting defaults off (Task 5) |
| G8 grab size | no cap in the code; it point-samples, so the diff grabs at the canvas height |
| G9 pass bounds | all nine poses inside them |
| G10 build cost | mean 0.5-8 ms over direct; worst 20-31 ms at the disc poses, above the 20 ms guess |

Task 1: before against after differs by mean 0.05-2.4/255, but two page loads of the same code differ by 0.13-5.4/255 (dust placement differs per load), so the change is below what shots can show.

Deviations from the plan as written:

- `FieldPlanInput` is `{ direct: true } | { direct: false, views, targets, eyeTolerance? }`, so the app passes `{ direct: true }` with no Task 5 work, and the workbench slider reaches the host.
- `fieldCacheAnchorEye` (new util): the key is taken at the cubes' or the candidate's eye while the live eye is within tolerance. The key's headers carry eye-derived lanes that compare exactly; a damped camera would never settle without it.
- The frame that submits the last step is already served.
- Forced direct frees the cubes; a moving eye keeps them for the next stop.
- `--diff` needs `--out <dir>`; `--tolerance <units>` sets the eye tolerance for the driver.
- The probe's dust renorm check compares direct frames on both sides.
- Perf Task 2b was not committed when this was built; Task 4c merges it.

## Results, Task 4b: the build split into 78 steps

Same driver and canvas. A build frame is timed alone with its own readback; its cost is the frame minus the median of that rebuild's eight settle frames, which are direct frames. Each pose rebuilds five times after a nudge of the eye (cubes kept, as after any move) and a step's cost is its median over the five. Median of three driver runs per pose, each run through the GPU lock.

| pose | direct | build mean | build worst | worst step over direct | worst single frame, build / direct | steps | frames, stop to ready |
| --- | --- | --- | --- | --- | --- | --- | --- |
| overview | 4.29 | 4.10 | 4.89 | +0.7 | 5.57 / 5.39 | 78 | 86 |
| edge-on | 5.16 | 5.29 | 5.96 | +0.8 | 6.83 / 6.66 | 78 | 86 |
| close | 6.18 | 6.39 | 7.29 | +1.1 | 8.59 / 8.70 | 78 | 86 |
| in-disc | 11.54 | 11.51 | 12.91 | +1.3 | 14.93 / 15.41 | 78 | 86 |
| core | 13.51 | 13.98 | 15.91 | +2.3 | 17.41 / 17.58 | 78 | 86 |
| sun-centre | 15.05 | 14.71 | 17.84 | +2.8 | 18.25 / 19.26 | 78 | 86 |
| sun-anticentre | 9.12 | 9.88 | 10.75 | +1.8 | 12.72 / 12.72 | 78 | 86 |

- **Target met.** The costliest step adds 0.7-2.8 ms to a frame, under direct + 4 ms at all seven poses, and the three runs agree within 0.9 ms per pose (core 2.4 / 2.3 / 2.3, sun-centre 2.9 / 2.8 / 2.7). Before the split the costliest step added 7.6-12.4 ms at in-disc, core and sun-centre (same statistic). 86 frames from the stop to the first served frame: 1.43 s at 60 fps, 8 of them settle.
- **Mean build frame** is a direct frame within the noise (-0.4 to +0.8 ms): the build's GPU work (60-85 ms at core and sun-centre) is spread over 78 frames.
- **The worst single frame of one rebuild is machine noise.** It sits 1.3-3.9 ms over direct, and the worst of as many plain direct frames sits 1.1-4.2 ms over: the two columns agree at every pose. This is why a step's cost is a median over five rebuilds.
- **The split is by instance span, not by scissor strip.** A strip re-runs the whole pass under a scissor, and what the scissor does not skip grows with what the face holds: at core 6 and 8 column strips of the field both cost 3.3-4.9 ms each, and 16 strips took a build's GPU time from about 70 to about 156 ms. A span draws a share of the tier's instance list onto what the face already holds: about 0.1-0.3 ms a step on top of the pass's own work (70 to 81-101 ms for 126 and 90 extra steps).
- **A span cannot seam.** The blend is additive and the order is the list's, so the cube is what one pass leaves: a served frame from the 78-step build is byte for byte the one from the 18-step build (1800 px grab, 0 differing bytes at overview, core, sun-centre and seam-corner, one page session).
- **Cost along the list is uneven for the field only.** Its first eighth costs 2.0-3.0 ms on every face at core, the other eighths mostly 1-2 ms. Nine uniform spans leave 3.0 ms at core; cutting the first eighth in two leaves 2.1 ms for the same 78 steps. Dust is even in thirds (up to 1.9 ms at core; two halves reach 3.3 ms). The DIG pass is one step: whole it costs under 1 ms at core and up to 2.9 ms at sun-centre.
- **The first build after the cache turns on, or after a resize, allocates the cubes.** That adds about 2 ms to its first dust step (3.2 ms at core, 3.7 ms at sun-centre) and to the first face's DIG step (2.2 and 3.5 ms): still under 4 ms, once.

Trade-off with uniform spans and fresh cubes, costliest step in ms over direct at core / in-disc / sun-centre (median of seven builds, one run each):

| spans per face (dust, field, DIG) | steps | frames to ready | costliest step |
| --- | --- | --- | --- |
| 1, 1, 1 | 18 | 26 | 12.1 / 7.6 / 12.4 |
| 2, 4, 2 | 48 | 56 | 5.1 / 4.5 / 5.7 |
| 3, 5, 3 | 66 | 74 | 4.5 / 4.1 / 4.9 |
| 3, 7, 3 | 78 | 86 | 4.0 / 3.5 / 4.0 |
| 4, 8, 4 | 96 | 104 | 3.7 / 3.7 / 4.8 |
| 5, 10, 5 | 120 | 128 | 3.1 / 4.0 / 3.5 |

Past about 80 steps the costliest step is the field's first span and the allocation, which more uniform spans do not shrink: hence the uneven field split.

Acceptance diff re-run with the split build, cache off against on in one page session:

| pose | mean /255 | p99.9 /255 | max /255 | pass |
| --- | --- | --- | --- | --- |
| overview | 0.041 | 2 | 9 | yes |
| edge-on | 0.031 | 3 | 9 | yes |
| close | 0.080 | 2 | 10 | yes |
| in-disc | 0.043 | 1 | 3 | yes |
| core | 0.050 | 1 | 1 | yes |
| sun-centre | 0.052 | 1 | 2 | yes |
| sun-anticentre | 0.034 | 1 | 1 | yes |
| seam-edge | 0.050 | 1 | 2 | yes |
| seam-corner | 0.044 | 1 | 1 | yes |

The same numbers as the 18-step build to the third decimal; no line or block in the ×16 images.

Driver changes: `--pose` takes a comma list; the build is a rebuild after a nudge, five times, with the settle frames as its direct reference; the row gains `buildWorstRaw`, `directWorstRaw` and `buildReadyFrames`. `direct` read 2-3 ms higher at core and sun-anticentre than in the Task 4 table: the machine, not the code.

## Results, Task 4c: with perf Task 2b (no young stars near the disc)

`68fda128c` cherry-picked and merged by hand. Same driver, canvas and method as Task 4b: median of three runs per pose through the GPU lock, default fade band (0.06 to 0.17 of the outer radius).

| pose | direct | hit | look | build mean | build worst | worst step over direct | worst single frame, build / direct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| overview | 4.38 | 2.63 | 1.06 | 4.32 | 4.98 | +0.6 | 5.35 / 5.35 |
| edge-on | 5.15 | 1.43 | 0.74 | 5.09 | 5.74 | +0.6 | 6.45 / 6.04 |
| close | 6.14 | 3.54 | 0.88 | 6.44 | 7.27 | +1.1 | 8.37 / 7.84 |
| in-disc | 8.28 | 0.72 | 0.38 | 8.51 | 9.52 | +1.2 | 11.28 / 11.86 |
| core | 6.93 | 0.74 | 0.73 | 7.47 | 8.53 | +1.6 | 9.63 / 9.63 |
| sun-centre | 9.55 | 0.70 | 0.73 | 10.21 | 11.50 | +2.0 | 13.30 / 13.17 |
| sun-anticentre | 3.60 | 0.75 | 0.37 | 3.68 | 4.90 | +1.4 | 5.60 / 4.50 |

78 steps and 86 frames from stop to ready at every pose, 1 submit per served frame and 2 per build frame, 118 MB of cubes, no step built while the eye moved.

- **A served frame is under 2 ms at in-disc, core and both Sun poses: 0.70-0.75 ms**, against 8.28, 6.93, 9.55 and 3.60 direct. The three runs gave 0.27-0.79 ms; the readings fall in two groups, near 0.37 and near 0.75, at every one of these poses, and both are under 1 ms. Turning the head costs the same.
- **Overview, edge-on and close are unchanged** (2.63, 1.43, 3.54 served): the eye is outside the band there, so the young tier is still drawn every frame and is most of a served frame.
- **`direct` is the perf plan's Task 2b result** to 0.03 ms at the four disc poses (8.28, 6.93, 9.56, 3.57 there).
- **Build.** The costliest step adds 0.6-2.0 ms (0.7-2.8 in Task 4b). No change was expected, the build never drew young; the difference is within what the machine moved between the two sessions.
- **Nothing new keys the cache.** The key's headers are the field's and the DIG's; the fade multiplies the young header's exposure alone, and the plan's young gate does not reach the step list (young is not a cached tier). Checked live: with the cache ready at sun-centre, in-disc and overview, moving the band so that young is gone everywhere and then shown everywhere left it ready with all 78 steps, over 20 frames each.
- **The fade is planned at the live eye, not the cubes' eye.** While served the eye is within the tolerance of the cubes', and the young pass and its header read the live one, as with the cache off.

Acceptance diff, cache off against on in one page session:

| pose | mean /255 | p99.9 /255 | max /255 | pass |
| --- | --- | --- | --- | --- |
| overview | 0.042 | 2 | 9 | yes |
| edge-on | 0.030 | 3 | 9 | yes |
| close | 0.078 | 2 | 11 | yes |
| in-disc | 0.049 | 1 | 3 | yes |
| core | 0.050 | 1 | 1 | yes |
| sun-centre | 0.052 | 1 | 2 | yes |
| sun-anticentre | 0.034 | 1 | 1 | yes |
| seam-edge | 0.049 | 1 | 3 | yes |
| seam-corner | 0.045 | 1 | 1 | yes |

Merge shape: `FieldPlanInput` carries the anchor view's `eye` beside the cache's `views`; the app's planner passes `{ direct: true, eye }`. In the cache case `eye` and `views[0].eye` are the same point said twice; Task 5 can drop one when the app passes its views.

## Results, Task 5: the app

My dev server, headless Chromium, 1600×900 at DPR 2 (canvas 3200×1800), `renderer: 'v2'`, auto-rotate off. Per pose one page session runs cache off, on, off, on; each leg is 90 pumped frames after `settled()`. Median of three sessions, each through the GPU lock. `sun-1.5kpc` is a pose of mine: in the disc plane 1.5 kpc beyond the Sun, looking through it at the centre.

| pose | field span off | on | wall clock off | on | merged slot sum off | on | GPU MB off | on |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| milky-way | 6.85 | 4.13 | 10.35 (97 fps) | 8.00 (125 fps) | 43.4 | 16.7 | 631.1 | 692.0 |
| milky-way-close | 5.60 | 4.16 | 8.50 (118 fps) | 8.10 (123 fps) | 31.7 | 18.4 | 631.1 | 692.0 |
| sun-1.5kpc | 5.28 | 0.36 | 8.30 (120 fps) | 6.25 (160 fps) | 41.6 | 12.7 | 631.1 | 691.9 |
| solar-system | none | none | 7.05 | 6.85 | 12.4 | 11.8 | 557.7 | 557.7 |

- Field span: the `mw-field` timing slot, ms. Wall clock: first submit of a frame to `onSubmittedWorkDone`, ms, with the frame rate that time alone would allow. The merged slot sum is ordinal only (it inflates on Apple Silicon).
- What a served frame still pays outside the disc (about 4 ms) is the young tier, which is not cached.
- The cubes cost 61 MB at this canvas (faces 520, 624 and 780 px).
- `solar-system`: the `milkyWayDisk` distance bands do not draw the v2 field within about 200 pc of the Sun or near the galactic centre, so the planner plans direct, nothing is built and no cube exists. A Sun-neighbourhood pose that shows the cache is at least about 1 kpc out.

A stop, left to the app's own frame loop (orbit 0.9 s, stop, watch 3.5 s, then 1.5 s idle). Frames are classed by what they encode: a build encoder, a resample pass, or a splat pass.

| pose | cache | frames after the stop | direct / build / served | stop to served | build frame interval, median / max ms | orbit frame interval ms | frames in 1.5 s idle |
| --- | --- | --- | --- | --- | --- | --- | --- |
| milky-way | off | 61 | 61 / 0 / 0 | | | 9.9 | 22 |
| milky-way | on | 90 | 7 / 78 / 5 | 85 frames, 769 ms | 8.8 / 11.4 | 10.2 | 23 |
| milky-way-close | off | 36 | 36 / 0 / 0 | | | 8.3 | 3 |
| milky-way-close | on | 90 | 7 / 78 / 5 | 85 frames, 700 ms | 8.3 / 11.3 | 8.3 | 3 |
| sun-1.5kpc | off | 36 | 36 / 0 / 0 | | | 8.3 | 3 |
| sun-1.5kpc | on | 90 | 7 / 78 / 5 | 85 frames, 700 ms | 8.3 / 10.4 | 8.3 | 3 |
| solar-system | on | 34 | no field pass | | | | 3 |

- The build gets its frames back to back at the display's rate (120 Hz here, so 0.7 s; 1.4 s at 60 Hz), then the loop sleeps: the idle frames are the sim clock's heartbeat, the same count with the cache off. The 22 idle frames at `milky-way` are there with the cache off too.
- Orbit, stop, orbit with pumped frames: 0 build frames in either orbit (the first one or two frames are still inside the eye tolerance and served), and 7 direct, 78 build, then served in the stop.
- Dome (`?dome`, five views, one run): 7 direct, 78 build, then served, the same as mono; wall clock 59.1 to 42.3 ms at `milky-way` and 74.2 to 57.9 ms at `sun-1.5kpc`; cubes 20 MB.

Cache off against on, one page load per pose, 8-bit canvas, with off against off again as the floor:

| pose | mean /255 | p99.9 | max | floor mean |
| --- | --- | --- | --- | --- |
| milky-way | 0.080 | 1 | 9 | 0.039 |
| milky-way-close | 0.122 | 3 | 16 | 0.048 |
| sun-1.5kpc | 0.041 | 1 | 2 | 0.031 |
| solar-system | 0.002 | 1 | 1 | 0.001 |
| dome, milky-way | 0.026 | 1 | 9 | 0.002 |
| dome, sun-1.5kpc | 0.019 | 1 | 2 | 0.006 |

All inside G9. The pairs and ×16 differences are in the session scratchpad (`cache/app/shots/`); the owner keeps the verdict.

What invalidates, as checked in the code:

- `dust` toggle, a generator or ISM-map step: `contentRevision`.
- Tier divisors, a resize, a FOV or view-rig change: the face sizes in the key, which also reallocates.
- Exposure and the disc fade: not in the cubes; the resample applies the live gain.
- Renderer back to v1, the setting off, or the disc not drawn: direct, which frees the cubes.
- Layer destroy: the host and its cubes go with it. The app has no device-lost handler; a lost device is a reload.

Views of one frame share the eye: every `ViewSpec` (`mainViewSpec`, `domeFaceSpecs`, `faceViewSpec`) has a zero `eyeOffsetMpc`, and the host declines the cache for a frame whose views do not. The PRELUDE cubemap captures do not run the field, so the planner's views are the ones that encode.

`loading` is voted only once the key has held for a frame, so auto-rotate never holds `settled()` back, and a shot taken after a stop waits for the served picture.

## Results, Task 6: under main's perf tasks 2-4

Workbench on the merged branch, same driver, canvas and method as Task 4b. The table is at `cutFloor` 1e-4, median of three rounds; the 1e-3 columns are one round after the second merge.

| pose | direct | hit | look | build mean | costliest step over direct | direct at 1e-3 | hit at 1e-3 | costliest step at 1e-3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| overview | 2.65 | 1.98 | 0.85 | 2.58 | +0.3 | 1.87 | 1.51 | +0.8 |
| edge-on | 2.64 | 1.03 | 0.81 | 2.62 | +0.4 | 2.14 | 0.95 | +0.7 |
| close | 3.80 | 2.23 | 0.91 | 3.73 | +0.7 | 2.59 | 1.69 | +0.6 |
| in-disc | 4.19 | 0.68 | 0.68 | 4.12 | +0.9 | 3.36 | 0.30 | +1.4 |
| core | 3.37 | 0.35 | 0.77 | 3.38 | +0.9 | 3.05 | 0.75 | +0.8 |
| sun-centre | 4.83 | 0.73 | 0.63 | 4.81 | +1.1 | 4.14 | 0.85 | +1.2 |
| sun-anticentre | 2.30 | 0.77 | 0.42 | 2.24 | +1.0 | 1.92 | 0.75 | +1.2 |

78 steps, 86 frames from stop to ready, 1 submit per served frame and 2 per build frame, 118 MB of cubes, at every pose and both floors.

- **A served frame is under direct at every pose**, by 0.4 to 3.3 ms at 1e-3. Main's tasks 2-4 halved direct at the disc poses (sun-centre 9.55 in Task 4c, 4.14 now), so the cache saves less than it did: at overview and close, where the young tier stays direct, 0.4 and 0.9 ms.
- **No step is over direct + 4 ms**, so the span split is not re-cut.

Acceptance diff, cache off against on in one page session:

| pose | mean /255 at 1e-4 | p99.9 | max | mean /255 at 1e-3 | p99.9 | max |
| --- | --- | --- | --- | --- | --- | --- |
| overview | 0.041 | 2 | 9 | 0.043 | 2 | 8 |
| edge-on | 0.031 | 3 | 10 | 0.031 | 3 | 11 |
| close | 0.080 | 2 | 10 | 0.081 | 2 | 8 |
| in-disc | 0.050 | 1 | 3 | 0.099 | 1 | 3 |
| core | 0.050 | 1 | 2 | 0.076 | 1 | 2 |
| sun-centre | 0.053 | 1 | 2 | 0.059 | 1 | 3 |
| sun-anticentre | 0.034 | 1 | 1 | 0.055 | 1 | 1 |
| seam-edge | 0.050 | 1 | 2 | 0.055 | 1 | 2 |
| seam-corner | 0.045 | 1 | 1 | 0.048 | 1 | 1 |

All inside G9 at both floors.

The app on the merged branch (same method as Task 5; 1e-4 is the median of three sessions, 1e-3 one session):

| pose | field span off, 1e-4 | on | off, 1e-3 | on |
| --- | --- | --- | --- | --- |
| milky-way | 4.29 | 2.82 | 3.38 | 2.00 |
| sun-1.5kpc | 3.74 | 0.39 | 3.05 | 0.39 |

- The wall clock no longer tells the two apart: both sit at the display's 8.3 ms interval (8.25 against 8.40, 7.20 against 6.95).
- Stop to served is 85 frames, 0.70 s, with 7 direct and 78 build frames and no build while orbiting, as in Task 5.

App pairs at 1e-3, cache off against on in one page load:

| pose | field exposure | mean /255 | p99.9 | max | floor mean |
| --- | --- | --- | --- | --- | --- |
| milky-way | 1 | 0.106 | 2 | 10 | 0.035 |
| milky-way-close | 1 | 0.124 | 3 | 14 | 0.051 |
| milky-way-close | 4 | 0.144 | 3 | 27 | 0.060 |
| milky-way-close | 0.3 | 0.212 | 2 | 8 | 0.030 |
| sun-1.5kpc | 1 | 0.246 | 2 | 3 | 0.027 |
| sun-1.5kpc | 4 | 0.126 | 2 | 3 | 0.015 |
| dome, milky-way | 1 | 0.055 | 2 | 10 | 0.001 |

- **A face is never cut for a dimmer gain than the one shown**: the pairs at exposure 4 pass like the ones at 1.
- **The octave costs up to 0.25/255 of mean difference at 1e-3**, where the gain sits mid-octave (exposure 0.3, or the Sun-distance fade at `sun-1.5kpc`; 0.045 there at 1e-4). The cube then holds light a direct pass at that gain has cut, so the picture gains that much when the cache starts to serve. Keying on the exact gain would remove it and rebuild on every change of exposure or fade.

## Results, Task 7: under main's perf tasks 6 and 7

Workbench on :5405, 2800×1800, cut floor 1e-3, ms per frame.

**Does the per-ray gate keep task 7's saving on direct frames?** Yes. Main (:5400, per-frame gate) and this branch (:5405, per-ray gate), `measureFieldAblation --minimal --configs dustMap --rounds 8`, alternating, median of three sessions each:

| pose | direct, main | direct, here | dust map draw, main | dust map draw, here |
| --- | --- | --- | --- | --- |
| overview | 1.96 | 1.93 | 0.12 | 0.26 |
| edge-on | 1.90 | 1.95 | 0.41 | 0.48 |
| close | 2.43 | 2.36 | 0.39 | 0.75 |
| in-disc | 2.44 | 2.46 | 0.87 | 0.95 |
| core | 2.18 | 1.86 | 1.27 | 1.13 |
| sun-centre | 2.78 | 2.73 | 1.18 | 1.28 |
| sun-anticentre | 1.65 | 1.58 | 0.51 | 0.39 |

- **In-disc and sun-centre keep it**: 2.46 against 2.44 and 2.73 against 2.78. Main's own totals there are 2.40 and 2.89.
- **Core is 0.3 ms lower here**, in all three sessions (1.96, 1.86, 1.81 against 2.06, 2.18, 2.23). The camera looks 17° off the plane there, so main's fade is 0.48 and every fragment pays; the per-ray gate still skips the rays within 8.6° of the plane.
- The draw column is the frame minus the frame without the draw and moves by 0.1 to 0.3 ms between sessions (overview on main: 0.21, 0.12, 0.05). Only the totals carry the claim.

One `--mode cache` round, and the acceptance diff:

| pose | direct | hit | costliest step over direct | mean /255 | p99.9 | max |
| --- | --- | --- | --- | --- | --- | --- |
| overview | 1.81 | 1.57 | +0.8 | 0.043 | 2 | 8 |
| edge-on | 1.93 | 0.85 | +0.7 | 0.032 | 3 | 9 |
| close | 2.43 | 1.46 | +1.0 | 0.082 | 2 | 9 |
| in-disc | 2.40 | 0.72 | +0.7 | 0.096 | 1 | 3 |
| core | 1.90 | 0.72 | +1.1 | 0.076 | 1 | 2 |
| sun-centre | 2.72 | 0.36 | +0.6 | 0.059 | 1 | 2 |
| sun-anticentre | 1.51 | 0.78 | +0.9 | 0.056 | 1 | 1 |
| seam-edge | | | | 0.055 | 1 | 1 |
| seam-corner | | | | 0.048 | 1 | 1 |

- All nine poses inside G9; 78 steps, 86 frames to served, 118 MB of cubes, as before.
- **The cache's margin shrinks as direct gets cheaper**: overview saves 0.24 ms served, close 1.0, the poses inside the disc 1.2 to 2.4.
- The probe passes with no warning.
