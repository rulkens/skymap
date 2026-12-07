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
};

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
  readonly encodes: readonly FieldTargetId[];
  readonly composites: readonly FieldTargetId[];
  /** The members of `encodes` filled from the cache this frame in place of their splat pass. */
  readonly fromCache: readonly FieldCacheTier[];
};
type FieldPlanInput = {
  readonly views: readonly FieldView[];
  readonly targets: GalaxyFieldRenderTargets; // sizes only
  readonly direct: boolean;
};
// GalaxyFieldHost: plan(input: FieldPlanInput): FieldFramePlan  (once per frame; may submit one face step)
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

### Task 5: the app

**Files:** `src/layers/milkyWay/frame.ts`, `MilkyWayFieldTuning.d.ts` and its defaults row, `docs/RENDERER.md`, `field/README.md`

- The planner passes `views.map(deriveFieldView)`, `fieldRenderTargetsOf(snapshot.renderTargets)` and `direct: !settings.field.cache`. `milkyWayFieldCompute.ts` and `milkyWayFieldPass.ts` do not change.
- Recorder and screenshots: I found no per-frame "offline" fact on `PassState` or `ReadyFrameContext` (G7). Find the recorder's existing flag and OR it into `direct`; if there is none, stop and ask.
- [ ] `/perf` at the `milky-way` pose with `renderer: 'v2'`, at rest and orbiting a body: both report hit cost and one submit per view.
- [ ] Dome mode: every face served from one cache, no seam at face joins.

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
| G7 recorder flag | Task 5 |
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
- Perf Task 2b was not committed when this was built. It changes `host.plan` and `planFieldFrame` too (an eye and a young fade): merge by hand.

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

