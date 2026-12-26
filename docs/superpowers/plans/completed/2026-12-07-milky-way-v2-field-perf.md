# Milky Way v2 field: frame time to 2 ms

The v2 analytic field costs 5–14 ms per frame in the galaxy workbench; the owner's target is
2 ms at close to today's look. This plan lands the first wave of levers one at a time, each
measured alone. It replaces the backlog item "Milky Way v2 field at v1's cost" and carries its
measurements.

**Rulings (owner, 2026-12-07):** first wave = levers A, B, C; pose deep links in the workbench;
small visible differences are acceptable when the owner signs off each one. Serial execution,
the perf gate runs after every task.

**Ground preparation:** none needed. Every lever changes shader internals behind the existing
`FieldFramePlan` encode list; lever A adds one encode id to that list, which is how the list
already grows.

## Baseline (2026-12-07, workbench, 1400×900 dpr 2, headless Chromium, Apple Silicon)

Wall clock ms per frame; a tier's cost is the drop when its target goes to divisor 64.

| pose           | az, el, dist (target)           | total | field | young | dustMap | dig  | shells |
| -------------- | ------------------------------- | ----- | ----- | ----- | ------- | ---- | ------ |
| overview       | 0.5, 1.05, 31                   | 4.90  | 1.12  | 2.44  | 0.28    | 0    | 0      |
| edge-on        | 0.5, 0.06, 30                   | 5.69  | 2.50  | 0.93  | 0.88    | 0    | 0      |
| close          | 0.5, 0.5, 14                    | 6.77  | 1.54  | 2.83  | 0.39    | 0.02 | 0.02   |
| in-disc        | 0.5, 0.03, 8                    | 13.97 | 5.51  | 3.76  | 1.80    | 0.51 | 0      |
| core           | 0.5, 0.3, 2                     | 11.57 | 3.04  | 3.92  | 1.96    | 0.11 | 0      |
| sun-centre     | 0.5, 0.03, 4.91 (origin)        | 18.18 | 6.08  | 6.37  | 2.25    | 0.76 | 0.08   |
| sun-anticentre | 3.64, -0.03, 4 (7.81, 0.27, 4.27) | 7.68  | 1.76  | 3.05  | 0.80    | 0.19 | 0.02   |

Field off: 0.14-0.60 ms. Measured by `npm run galaxy-renderer:perf`; first and last "all" runs agree within 0.12 ms at every pose.

Earlier findings that still stand (2026-11-10): the young tier is fully fill-bound; field and
dustMap are about half fill-bound (exponent 0.5–0.65); shells have no bandwidth cost; the
per-component dust branch in `dustAttenuation.wesl` cost 1.7–1.9 ms outside and 4.1 ms in-disc.
Refuted: drawing shells straight into HDR, caching at rest.

## The perf gate (every task from 1 on)

1. Before touching code: `npm run galaxy-renderer:perf -- --url <your server>` and keep the table.
2. After: the same command. Add both rows to **Results** below.
3. A total that is not lower by more than 0.3 ms at any pose, or is higher at any pose, **halts
   the task**: do not commit, reply with both tables.
4. Shoot each pose before and after (`npm run shot -- '<pose link>' --url <your server>`) into
   the session scratchpad and name the paths in the reply. The owner signs off the pairs.

## Tasks

### Task 0: pose deep links and a committed perf driver

**Files:** `tools/galaxy-renderer/@types/engine/ViewPose.d.ts`,
`tools/galaxy-renderer/src/engine/camera/createOrbitCameraInput.ts`,
`tools/galaxy-renderer/src/ui/Viewport/Viewport.tsx`, new
`tools/galaxy-renderer/src/engine/camera/utils/parseViewParam.ts` (+ test), new
`tools/galaxy-renderer/perf/fieldPerfPoses.ts`, new
`tools/galaxy-renderer/perf/measureFieldPerf.ts`, `package.json`,
`tools/galaxy-renderer/README.md`

**Contract:**

```ts
type ViewPose = { readonly az: number; readonly el: number; readonly dist: number; readonly target: Vec3 };
parseViewParam(search: string): ViewPose | null; // ?view=az,el,dist[,tx,ty,tz]; target defaults to the origin
type FieldPerfPose = { readonly name: string; readonly pose: ViewPose };
```

- `?view=` applies the pose at boot, snaps the damped camera to it and turns auto-rotate off.
- `FIELD_PERF_POSES`: the five baseline poses, plus `sun-centre` (eye at the Sun's galactocentric
  radius in model units, in the disc plane, looking at the centre) and `sun-anticentre` (the same
  eye looking outward). Derive the radius from the repo's constants; do not invent it.
- `npm run galaxy-renderer:perf -- --url <url> [--pose <name>] [--json]` prints the baseline
  table's columns. Method, already proven in the session scratchpad script
  `mwPerf.mts`: boot `?probeReadback`, per pose `setView`, 200 settle steps, then five
  repetitions of (41 × `engine.step()` + `await engine.sample()`) minus (1 step + sample), over
  40, median. Knock-outs set one divisor to 64 through `setRender`. Pass page code to
  `page.evaluate` as a string (tsx injects `__name` into serialised functions).
- README "Measuring performance" gains the command and the pose links.

- [x] Test `parseViewParam reads three or six numbers and rejects anything else`.
- [x] Implement; run the driver once and replace the three single-run baseline rows above.
- [x] Commit.

### Task 0b: is the compute chain really idle per frame?

The ISM map, orientation, CDF scans and placement dispatches are keyed stages
(`src/layers/milkyWay/field/data/galaxyFieldStages.ts`), so they should run only when an input
changes. Nobody has measured that, and the app's frame row may do work the workbench does not.

**Files:** `tools/galaxy-renderer/perf/measureFieldPerf.ts`, and a debug counter where the stage
graph and the queue can be observed without changing production behaviour

**Contract:** the driver reports, per pose, stage runs per frame and `queue.submit` calls per
frame, at rest and while the camera moves (averaged over 40 frames after settling). The same two
numbers are read once in the app with `renderer: 'v2'` at the `milky-way` pose.

- [x] Expected: 0 stage runs and 1 submit per frame. Anything else is a finding: name the stage
      and the key that churns, and stop for a ruling before fixing it.
- [x] Also report what the app's field compute row encodes per frame and per view
      (`src/layers/milkyWay/frame.ts`) that the workbench does not.
- [x] Commit.

As landed: no finding. Counted by wrapping `GPUQueue.submit`, `beginComputePass` and
`beginRenderPass` in an init script (`tools/galaxy-renderer/perf/gpuCountInitScript.ts`), no
production code touched. Workbench, all seven poses: 0 compute passes and 1 submit per frame,
still and moving. App at the `milky-way` pose with `renderer: 'v2'`: 1 submit and 0 compute
passes per frame, at rest (not measured moving).

### Task 1 (lever A): dust transmittance once per pixel — `review: yes`

Today every emission fragment recomputes the four slice attenuations from the dust map
(`dustAttenuation.wesl:78-103`): seven `vec3` `exp` that depend only on the pixel.

**Files:** `src/services/gpu/shaders/milkyWay/field/dustAttenuation.wesl`, `io.wesl`, new
`src/services/gpu/shaders/milkyWay/field/dustTransmit/{vertex,fragment}.wesl`, new
`src/layers/milkyWay/field/render/encodeDustTransmitPass.ts`,
`createFieldPipelines.ts`, `createGalaxyFieldRenderer.ts`, `planFieldFrame.ts`, the
`FieldTargetId` set and its app and tool target allocation (`fieldTargetRows.ts`,
`tools/galaxy-renderer/src/engine/gpu/createGalaxyRenderTargets.ts`)

**Contract:**

- A fullscreen pass `dustTransmit` runs right after `dustMap`, at the dust map's size, and writes
  the four per-slice RGB attenuations (the `sliceAtten0..3` of today's shader, unchanged maths)
  into three `rgba16float` attachments:

  | attachment | r    | g    | b    | a    |
  | ---------- | ---- | ---- | ---- | ---- |
  | 0          | T0.r | T0.g | T0.b | T1.r |
  | 1          | T1.g | T1.b | T2.r | T2.g |
  | 2          | T2.b | T3.r | T3.g | T3.b |

- `componentEmission` samples those three (linear) and returns
  `color · amplitude · sqrt(π/2a) · Σ mass_k · T_k`. `sliceTransmitRatio` and every `exp` of
  optical depth leave the per-component path. No dust means `T_k = 1`.
- `dustPresent` keeps reading the raw dust map.
- The dust map no longer needs binding in the emission pipelines; drop it there.

Known visible difference: attenuation is now filtered after the `exp` instead of before.

As landed: the three attachments are the layers of one array target
(`GalaxyFieldRenderTargets.dustTransmit`, app row `mw-field-dustTransmit` on the dust map's
divisor), outside `FieldTargetId`, and the pass rides the `dustMap` encode; a new id would have
needed a divisor, a slider and a timing slot. The `dustApplies` gate is gone; extras keep a
one-evaluation path behind the primary gate.

- [x] Perf gate before. Implement. Perf gate after. Commit only if it passes.

### Task 2 (lever B): erfc-free fast path, per-instance work in the vertex stage — `review: yes`

**Files:** `lib/gaussianIntegral.wesl`, `milkyWay/field/dustAttenuation.wesl`,
`fieldSplat/{io,vertex,fragment}.wesl`, `hiiSplat/{io,vertex,shadeCommon}.wesl`,
`dustMap/{io,vertex,fragment}.wesl` (all under `src/services/gpu/shaders/`)

**Contract:**

- With `x_k = (b + a·t_k)/sqrt(2a)` for the four slice edges (`t_0 = 0`): when no `x_k` lies in
  `(-3, 3)`, every `expHalfErfc` is 0 or `2·exp(-q/2)` to within 1e-5, so the whole mass
  `2·exp(-q/2)` goes to the one slice whose edges bracket `x = 0` (none when `x_0 ≥ 3`). One
  `exp`, no polynomial. Otherwise the present four-evaluation path runs unchanged.
- The same test serves the dust map's four tails.
- Per-instance values move to flat varyings computed in the vertex stage: the six inverse
  covariance lanes, `M·(eye − centre)`, `colour · amplitude · renorm`, and the primary-galaxy
  flag. The emission fragments stop reading `comps`. The ray quadratic uses the precomputed
  `M·o` for `b`; `q` keeps its evaluation at the closest point (`gaussianIntegral.wesl:66-71`
  says why).

As landed: the fast path only. The saturation bound is 3.1, not 3: an f32 sweep puts the error of
the shortcut at 1.1e-5 of the column at 3 and 5.9e-6 at 3.1. The flat varyings are parked on
branch `parked/mw-perf-task2` (`7741a0e36`): alone they cost 0.5 ms at close and 2 ms at in-disc
and core (five more flat `vec3` interpolants per fragment against one storage read), more than
the fast path wins back. The unused `gaussianRayIntegral` and plain `erfc` are deleted.

- [x] Perf gate before. Implement. Perf gate after. Commit only if it passes.

### Task 2b: no young stars near the disc — `review: yes`

Owner, 2026-12-07: around the Sun and in-disc poses the app shows its own stars, so the young
tier fades out completely there and is not drawn. That also removes the tier's artifacts at those
poses. Only the young tier; shells and DIG are untouched.

**Files:** new `src/layers/milkyWay/field/host/utils/youngDiscFade.ts` (+ test),
`src/layers/milkyWay/field/data/fieldCalibration.ts`, `FieldHostTuning`,
`host/utils/planFieldFrame.ts`, `host/subsystems/createGalaxyFieldHost.ts`,
`header/render/buildFieldHeaderInputs.ts`, `src/layers/milkyWay/frame.ts` and the field compute
row, the workbench's render settings and one slider pair in its HII section

**Contract:**

```ts
/** 0 = not drawn, 1 = full. `eye` in the galaxy frame (disc plane = XZ, pole +Y). */
youngDiscFade(eye: Vec3, outerRadius: number, band: { gone: number; full: number }): number;
```

- The distance is from the eye to the disc as a flat slab of radius `outerRadius`:
  `hypot(max(0, r − outerRadius), |eye.y|)` with `r = hypot(eye.x, eye.z)`. The fade is a
  smoothstep from `band.gone` to `band.full`, both fractions of `outerRadius`.
- Calibration defaults: `youngDiscFadeGone: 0.06`, `youngDiscFadeFull: 0.17` (about 1 kpc and
  3 kpc for the Milky Way). The owner tunes them in the workbench.
- The fade multiplies the young tier's own header exposure, no other tier's.
- At fade 0 the plan omits `young` from `encodes` and `composites`, so the pass and its upsample
  cost nothing. The fade depends on the eye position only, so one plan still serves every view of
  a frame.

As landed (built on side branch `mw-perf-young-fade`, cherry-picked here after task 3):
`GalaxyFieldHost.plan` takes the eye, the app's planner passing the anchor view's in the galaxy
frame; the header's fade is one more lane of `deriveFieldFrameLanes`, per view. A band dragged
inside out (`full` under `gone`) is a hard step at `gone`. The slider pair sits in the workbench's
YOUNG STARS group. The core pose is only just inside the band (0.056 of the outer radius against
0.06).

- [x] Test `youngDiscFade is 0 in the band, 1 beyond it, and 1 beside the disc in its plane`.
- [x] Test `planFieldFrame omits young at fade 0`.
- [x] Perf gate before and after (expect the young column to vanish at in-disc, core and both
      Sun poses, and no change at overview, edge-on and close). Commit.

### Task 3 (lever C1): tight oriented quads — `review: yes`

`splatSilhouette.wesl` bounds a component by a sphere of 4.5 × its largest sigma.

**Files:** `src/services/gpu/shaders/lib/splatSilhouette.wesl`, the three splat `vertex.wesl`
files, new test beside any existing shader-maths test if a TS mirror of the conic is written

**Contract:**

- With `o = eye − centre` in view axes and `d = (tx, ty, 1)` in tangent space, the rays within
  the cut are exactly `dᵀ C d ≥ 0`, `C = (M o)(M o)ᵀ − (oᵀ M o − cut²) M`. When that conic is an
  ellipse in front of the camera, the quad is its oriented bounding rectangle. Otherwise the
  present bounding-sphere and fullscreen paths run unchanged.
- The quad must be conservative: the fragment `q > cut²` test stays and must never be what
  shapes a visible edge.
- The behind-camera and angular culls stay.
- Culling additions (owner asked 2026-12-07 whether the parts are GPU-culled; today it is
  per-instance in the vertex stage only): replace the diagonal-cone test with the exact frustum
  rectangle where the conic bound gives it for free, and collapse a quad whose bound is under one
  texel AND whose peak is under the pass floor.
- Measure first: the driver reports live instance counts per tier and a vertex-only cost per tier
  (every quad collapsed to zero area). A dust-map vertex share above 0.3 ms is reported as a
  finding for its own task (compute cull + indirect draw); it is not built here.

As landed: the axis-aligned bound only; the anatomy run priced the oriented rectangle at 0.15 ms
more at most, and did the measuring.

- The footprint is the cut ellipsoid's, met with that of the truncation sphere `cut · boundRadius`
  (the young chain stores a smaller `boundRadius` to clip at 3 sigma). Per screen axis: the two
  tangent slopes of the body's projection, a half-infinite bound when it straddles the camera
  plane, the whole axis only when the eye is inside the projection. `cut` is a parameter of
  `splatNdc`.
- The maths is the census's (`fieldCensus.ts` on `parked/mw-perf-census`) in an f32-stable form:
  Σ is never formed, the view axes go through the inverse Cholesky factor of `M`, and the
  discriminant is a difference of two squares. An f32 emulation on the live records, 8 million
  on-screen surface points at the seven poses, puts 9 outside the bound, by 1.4e-5 texels at
  most, all on the unpadded sphere's own edge.
- The ellipsoid's bound is padded by one texel plus 0.1%. The sphere's is not: one texel more of
  a 3 sigma edge drew a ring of up to 8/255 round compact young components.
- The cone cull stays, because a half-infinite box can cross a frustum its footprint never
  enters. The frustum-rectangle cull is added.
- Whole-screen quads left (field / dust / HII): in-disc 20 / 2 / 1, core 12 / 1 / 0, both Sun
  poses 72 / 4 / 26, none elsewhere. Before: field 138, 357, 278 and 183.
- Behaviour change: a young component whose truncation sphere straddled the camera plane fell
  back to the whole screen and showed its skirt out to 4.5 sigma. It is now clipped at its
  sphere like everywhere else.
- Not built: the collapse of a sub-texel quad under the pass floor. It needs Task 4's `FLOOR`.

- [x] Perf gate before. Implement. Perf gate after. Commit only if it passes.

### Task 4 (lever C2): adaptive cut — `review: yes`

**Files:** `lib/splatSilhouette.wesl`, the splat vertex and fragment files, `io.wesl` if the
floor rides the header

**Contract:** `cut² = min(4.5², 2·ln(peak / FLOOR))`, where `peak` is the component's largest
possible integrated value (`amplitude · max(colour) · sqrt(2π) · largest sigma · exposure`; for
dust the same without colour and exposure) and `FLOOR` is one named constant per pass, set so the
dropped light is below what the target can show. Computed once per instance in the vertex stage,
used by both the quad and the fragment cut.

As landed, for the field pass and the three HII tiers:

- `splatCutSq` (`lib/splatSilhouette.wesl`) runs once per instance in the vertex stage. The quad
  is sized with it, and the fragment gets it in the flat slot it already had: `inst: u32` became
  `instCut: vec2<u32>` (index, bits of `cut²`). No new interpolant. With the floor at 0 the
  plumbing alone read +0.01, +0.05 and +0.03 ms at overview, in-disc and sun-centre: noise.
- Not a record lane: all 16 floats of `FieldComponentRec` are taken, four compute stages write
  records on the GPU, and the arm and spur renorm is only known when the pass draws.
- `peak = |amplitude| · renorm · max(colour) · exposure · galaxy weight · sqrt(2π) · sigma`, with
  the largest sigma bounded from above by `tr(Σ⁴)^(1/8)`: the same from every view, at most
  `3^(1/8)` too large (0.27 on `cut²`).
- `FLOOR` is `render.cutFloor`: calibration default 1e-3 by the owner's ruling (landed at 1e-4),
  workbench slider "Cut floor", header lane `camRight.w`. 0 turns the adaptive cut off.
- Exposure: the vertex stage reads the header's own exposure and galaxy weight, the two lanes the
  fragment multiplies by, so the cut follows the live exposure and needs no worst case. A pass
  drawn at one exposure and scaled afterwards packs `cutFloor / scale` (`FieldHeaderInput`).
- The truncation sphere stays at `SPLAT_CUT · boundRadius`: the adaptive cut only shrinks the
  ellipsoid, so the young tier still clips at 3 sigma.
- A component whose peak is under the floor (`cut² = 0`) draws nothing, at any size. That is
  Task 3's deferred collapse.
- The HII texture terms (grain, stars, erosion) are not in the peak: they average 1, so the
  floor is on the smooth envelope.
- Not built: the dust map. Its floor is on optical depth, and the carve, noise, detail and
  consume-time renorm multipliers have no clean per-instance bound. The census puts 17 to 19% of
  its fragments under a 1e-4 floor.
- The arm and spur renorm bindings moved to `fieldSplat/renorm.wesl`, read by both stages.

- [x] Perf gate before. Implement. Perf gate after. Commit only if it passes.

### Task 5 (lever E): cheaper young-star grain — `review: yes`

`starGrainTerm` (`hiiSplat/starGrain.wesl`) costs up to one warp fetch, three 3D fetches and three
`pow` per young fragment. The three octaves sit at 1×, 4× and 16× the tile frequency, so they
cannot share one 128³ texel grid: "one fetch" is not reachable without a 2048³ volume. What is
reachable is below. Added by the owner 2026-12-07.

**Files:** `src/services/gpu/shaders/milkyWay/field/hiiSplat/starGrain.wesl`,
`starGrainBake.wesl`, `src/layers/milkyWay/field/render/bakeVolumeTexture.ts` and its caller in
`createGalaxyFieldRenderer.ts`, `tools/galaxy-renderer/perf/measureFieldPerf.ts`

**Contract:**

- Step 1, price it: the driver gains a `grain off` knock-out (grain term forced to 1). If the
  grain costs under 0.3 ms at every pose, stop here and report; the task ends with the knock-out
  committed.
- Step 2, if it earns it:
  - the contrast `pow` and the gain move into the bake (re-baked when the contrast knob moves),
    so a tap is a fetch and nothing else;
  - the volume gets a mip chain, and each octave reads the mip matching its pixel footprint in
    place of the hand-rolled band-limit weight, so a sub-pixel octave resolves to the mean
    instead of fading by a computed weight;
  - an octave whose footprint is past the coarsest mip still skips its fetch.

**Hard constraint (owner, 2026-12-07): no visible texture repeat.** Everything that breaks the
tile repeat today stays exactly as it is: the domain-warp fetch, its golden-ratio period
(`STAR_GRAIN_WARP_SCALE`), the live warp amplitude, and the half-tile offsets between octaves. No
step may trade any of them for speed. The task's shots include a long young-star chain seen
close, where a repeat would show, next to the same view with the warp amplitude at 0 as proof
that the view would reveal one.

Known visible difference: mip filtering replaces the linear weight ramp, so the grain's fade with
distance changes shape.

Not landed in this plan, by the owner's ruling of 2026-12-08: it is the first follow-up PR. Built
on `parked/mw-perf-grain` (`ea45d5d27`): a mip chain with a footprint-matched level saves 1.2,
0.4 and 1.4 ms at overview, edge-on and close (on task 1's code; about 0.65, 0.4, 0.8 now) with
no repeat, but the arm speckle becomes smooth wisps and the tier reads 11-18% brighter. The owner
looked at it and ruled that with some tuning it is good enough to land.

### Task 6 (lever F): the dust tier's own cut — `review: yes`

Census round 2 (2026-12-07 09:10): inside the disc the dust map is the frame (2.2-2.8 ms of
3.4-4.9), and the dust tier still cuts every component at the fixed 4.5 sigma.

**Files:** `src/services/gpu/shaders/milkyWay/field/dustMap/{io,vertex,fragment}.wesl`,
`lib/splatSilhouette.wesl`, the dust header's packing, calibration, one workbench slider

**Contract:** the cut of a dust component is where its optical depth through the centre falls
under `dustCutFloor` (calibration default 3e-4, 0 = off, a "Dust cut floor" slider beside "Cut
floor"), sized per instance in the vertex stage as Task 4 does for light, from an upper bound of
the peak column that includes every multiplier above 1 (noise, carve, detail, renorm).

As landed: the carve's own edge, no floor.

- `dustCarveMask` is exactly 0 past `RHO0 + halfWidth` sigma whatever the noise reads, because
  the noise only pulls the boundary inward: 3.48 sigma at the default sharpness (`cut²` 12.1
  against 20.25). Until now those fragments paid the cut test and the noise fetch, then
  returned 0. `dustCutSq` (`dustMap/carve.wesl`) is that edge, read by both stages: the quad
  is sized with it and the fragment tests against it.
- No knob, no header lane, no varying: the cut is the same for every carved component, so
  each stage computes it from the header. With carving off it is 4.5 sigma as before.
- Not landed, parked on `parked/mw-perf-task6` (`3918a0e64`): `dustCutFloor` as specified
  above (calibration 3e-4, lane `dustSlices.w`, slider, per-instance cut in the flat slot). A
  component's peak column is 0.23 to 0.65, so a 3e-4 floor cuts at `cut²` 14 or more: past
  the carve's edge for over 99% of components. Measured on top of the carve edge: the same
  image at floor 3e-4 as at 0 (ten poses), and in-disc 1.11 ms saved against 1.12 without it
  (1.25 and 1.15 at 1e-3 and 3e-3; spread 0.5 to 1.5 under another GPU client). Even 1e-2
  stays within 1/255. The floor would only pay with carving off.
- Its peak bound, for whoever takes it up: renorm exact; erosion `1 + amplitude` (the noise
  is `rgba8unorm`, so the shaped term is at most 1); map detail `DETAIL_MAX` (8) scaled by the
  edge-on gate, since the bake does not clamp the ratio; carve at most 1.

- [x] In one page load, the old cut against the carve edge at the ten poses: at most 1/255, on
      0.06 to 0.83% of pixels, scattered single-step flips and no ring. The dropped fragments
      all returned 0; a smaller quad interpolates the ray's NDC with different rounding.
- [x] Perf gate before and after. Commit only if it passes.

### Task 7 (lever G): cheaper dust texture work — `review: yes`

Half the dust tier's cost is its noise, carve and detail fetches (ceiling 1.0, 1.25 and 1.5 ms at
in-disc, core and sun-centre). Task 5 found the same shape in the star grain: unmipped,
minified 3D fetches. Measure first which fetch costs what.

**Files:** `dustMap/fragment.wesl`, the noise volumes' creation

As landed: the detail term is skipped where its edge-on fade is 0. No mip chain.

- The fade (`smoothstep(0.15, 0.45, |camFwd.y|)`) is one value per frame, and it is 0 whenever
  the eye looks along the disc: in-disc, edge-on, both Sun poses, grazing, low-skim,
  arm-inside. There the term multiplied by exactly 1, yet both its fetches (the 3D breakup and
  the 2D map) were paid per fragment. The fragment now tests the fade before the block.
- Each fetch forced to one texel, on task 6, saved at in-disc, core and sun-centre: erosion
  and carve noise 0.55, 0.89, 0.87 ms; detail breakup 0.33, 0.45, 0.52; detail map 0.00, 0.01,
  0.05; all three 0.51, 0.81, 0.82. They do not add: the two 3D fetches read one volume, and
  removing either takes most of the cost. (The noise figure also counts a changed carve pass
  rate, so it is a ceiling.)
- After the skip, noise from one texel saves 0.04 and 0.18 ms at in-disc and sun-centre:
  nothing is left to win where the fade is 0. At core (fade 0.48) the detail term still costs
  0.6 ms and the noise 0.6; at close (fade 1) the detail term 0.3.
- A mip chain that keeps the image buys nothing. The band weights hold a band at full weight
  down to one pixel per wavelength, so a level that still carries every weighted band only
  applies past 16 texels per pixel: measured within 0.2 ms of zero at all seven poses (the
  fetch squeezed into the level's memory footprint, a wrong image, timing only).
- A mip matched to the pixel footprint (level = log2 texels per pixel) would save about 0.55
  to 0.77 ms at core, 0.27 to 0.41 at close and nothing elsewhere, by the same squeeze. It
  drops bands the shader still weights, so the dust would read softer: not built, the look
  was never rendered. The owner's call whether core and close are worth a softer dust.
- Not built: skipping the breakup fetch where its band is unresolved (exact, measured 0).

- [x] Measure each fetch alone (forced to one texel, as Task 5 did) at in-disc, core, sun-centre.
- [x] Build only what the measurement supports. In one page load the skip against task 6 is
      the same image, bit for bit, at the ten poses (a temporary switch, since removed).
- [x] Perf gate before and after. Commit only if it passes.

### Task 8 (lever H): eye-inside instances at quarter resolution — not built

At the Sun poses 48-50 field instances cover the screen because the eye is inside them (half the
field's fragments there). Predicted 0.3, 0.15, 0.85, 0.5 ms at in-disc, core and the two Sun
poses from a quarter-resolution target for them. The app does not draw the field near the Sun or
the centre, so price it at app poses before building.

Not built: those components carry the dust map's detail through the transmittance, so a
quarter-resolution target blurs the dust lanes unless the slice masses are accumulated low-res
and the transmittance applied at composite time (three more targets). Up to 0.6 ms at poses the
app does not draw; in the successor backlog item.

## Results

| after task | overview | edge-on | close | in-disc | core | sun-centre | sun-anticentre |
| ---------- | -------- | ------- | ----- | ------- | ---- | ---------- | -------------- |
| baseline   | 4.90     | 5.69    | 6.77  | 13.97   | 11.57 | 18.18      | 7.68           |
| before task 1 | 4.87  | 5.70    | 6.77  | 14.13   | 11.55 | 17.95      | 7.59           |
| after task 1 | 4.47   | 5.13    | 6.19  | 11.58   | 10.41 | 14.91      | 6.64           |

| before task 2 | 4.47  | 5.14    | 6.22  | 11.69   | 10.40 | 14.94      | 6.68           |
| after task 2 | 4.20   | 4.83    | 6.09  | 11.21   | 10.06 | 14.03      | 6.58           |

| before task 3 | 4.18  | 4.70    | 6.41  | 10.69   | 10.07 | 14.05      | 6.48           |
| after task 3 | 3.78   | 3.54    | 5.24  | 7.01    | 6.24  | 9.49       | 5.34           |

| before task 2b (on task 1) | 4.44 | 5.14 | 6.15 | 11.57 | 10.41 | 14.88 | 6.49 |
| after task 2b (on task 1) | 4.44 | 5.14 | 6.17 | 8.28 | 6.93 | 9.56 | 3.57 |

| before task 4 | 3.74  | 3.54    | 5.12  | 4.94    | 4.07  | 5.83       | 2.95           |
| after task 4 | 2.75   | 2.71    | 3.73  | 4.16    | 3.36  | 4.85       | 2.26           |
| task 4, floor 1e-3 (before the ruling) | 1.90 | 2.25 | 2.58 | 3.46 | 2.83 | 4.20 | 1.93 |
| after cut floor 1e-3 (owner's ruling) | 1.96 | 2.22 | 2.58 | 3.64 | 3.03 | 4.19 | 1.90 |

| before task 6 (cut floor 1e-4) | 2.66 | 2.58 | 3.84 | 4.18 | 3.44 | 4.80 | 2.33 |
| after task 6 (cut floor 1e-4) | 2.61 | 2.43 | 3.59 | 3.55 | 2.64 | 3.99 | 2.04 |

| before task 7 (task 6 on cut floor 1e-3) | 1.91 | 1.99 | 2.43 | 2.91 | 2.28 | 3.43 | 1.59 |
| after task 7 | 1.86 | 1.88 | 2.47 | 2.40 | 2.25 | 2.89 | 1.47 |

After task 1 is the per-pose median of five runs: another GPU client put one drift warning,
at a different pose, in each; the first totals agree within 0.1 ms except where it struck.

Task 2 rows are per-pose medians of the first `total` over two to seven runs, with other agents
measuring on the same GPU: runs agree within 0.15 ms at every pose but in-disc, where the
baseline read 11.57 to 11.97 and the fast path 10.78 to 11.43 across sessions. Core was
interleaved, baseline 10.36 and 10.40 against 10.06, 10.06 and 10.07. With the ISM generator off
(the one deterministic load) the canvas matches the baseline to 1/255 at all seven poses.

Task 3: after is the per-pose median of three runs under the GPU lock, within 0.11 ms of each
other but for one contended run at core (7.26) and one at sun-centre (14.02). Before is one fresh
run per pose on the same night. The anatomy run predicted savings of 0.40, 2.16, 1.27, 3.63, 3.90,
4.14 and 0.75 ms; measured 0.40, 1.16, 1.17, 3.68, 3.83, 4.56 and 1.14. With the ISM generator
off the canvas matches the baseline to 1/255 at the seven poses and at three more (eye inside an
arm, grazing the disc plane, skimming low over the disc).

Task 2b was measured on its side branch, on task 1's code without tasks 2 and 3: per-pose median
of three runs, before and after interleaved on two servers. Its young column went from 3.06,
3.01, 4.59 and 1.42 ms to 0 at in-disc, core, sun-centre and sun-anticentre, where the frame has
no `hii:young` pass; it stayed at 2.4, 0.9 and 2.7 ms at overview, edge-on and close. The stacked
figure is task 4's before row.

Task 4 rows are per-pose medians of three runs under the GPU lock, within 0.25 ms of each other
(0.3 at overview before). Before is tasks 1 to 3 and 2b stacked. With the ISM generator off, the
canvas at floor 1e-4 matches the before set to 1/255 at all ten poses, on 0.8 to 2.7% of
channels, along single-step contours of the smooth gradient: no ring or step at any cut edge. At
1e-3 it differs by up to 9/255 (edge-on) and by over 1% on 10 to 73% of the channels bright
enough to judge: the far arms' young stars and arm cloud dim. That is outside the 1% bar; the
owner saw the edge-on pair and ruled 1e-3 the default all the same (sign-off below). The row
after the ruling is the same code measured again that morning, 21 clean runs within 0.21 ms per
pose: in-disc and core read 0.18 and 0.20 ms above the night's figures, the rest within 0.06.

Task 6 rows are per-pose medians of three whole-driver runs under the GPU lock, before (a
second worktree at the parent commit) and after interleaved; runs agree within 0.16 ms but
for one drifting run at close. The dust map's own column went from 0.10, 0.63, 0.48, 1.88,
2.00, 2.24 and 0.74 ms to 0.12, 0.52, 0.38, 1.39, 1.27, 1.45 and 0.51. A paired A/B inside one
page (six rounds, a temporary switch) read the saving as -0.02, 0.16, 0.23, 0.72, 0.50, 0.70
and 0.42 ms. Both rows were measured before the cut floor moved to 1e-3.

Task 7 rows: the same method, on the 1e-3 floor, no drift warning in six runs; runs agree
within 0.2 ms but at sun-centre (0.31 before, 0.25 after). Its before
row is also task 6 on what main ships. The dust map's column went from 0.11, 0.50, 0.27, 1.31,
1.14, 1.61 and 0.44 ms to 0.08, 0.37, 0.26, 0.79, 1.00, 1.07 and 0.11. Close reads 0.04 ms
higher, inside its run spread: the fade is 1 there and the path is the one it was. The pricing
figures in the task's note are paired A/B rounds inside one page (four to eight rounds, spread
mostly 0.2 to 0.9 ms): read them to 0.2 ms, no finer.

Exp-free erfc (Abramowitz & Stegun 7.1.27 in place of 7.1.26, one `exp` per column): measured
on task 4, −0.03, +0.01 and 0.00 ms at sun-centre, in-disc and close (two interleaved pairs,
inside the noise), canvas within 1/255 at the ten deterministic poses. Not landed.

Light dropped at floor 1e-4 and 1e-3, as a share of each tier's own (census, an upper bound: it
uses the exact largest sigma):

| tier      | overview, edge-on, close | in-disc     | core        | both Sun poses |
| --------- | ------------------------ | ----------- | ----------- | -------------- |
| field     | 0.10% / 0.95%            | 0.11 / 1.06 | 0.91 / 6.86 | 0.20 / 1.91    |
| its arm cloud | 0.41% / 4.06%        | 0.45 / 4.52 | 3.90 / 26.9 | 0.84 / 8.09    |
| dig       | 0.28% / 2.85%            | 0.32 / 3.18 | 2.74 / 27.4 | 0.59 / 5.86    |
| young     | 0.18% / 1.82%            | no pass     | no pass     | no pass        |
| shells    | 0 / 0                    | 0 / 0       | 0 / 0       | 0 / 0          |

Owner sign-off: task 1, all seven poses, 2026-12-07. Tasks 2, 2b, 3 and 4 together, all seven
poses (task 1's shots against task 4's), 2026-12-07 morning, dash ask 83S4. In the same ask the
owner ruled the cut floor to 1e-3 (over the recommended 1e-4). Tasks 6 and 7, the one-load
in-disc pair, 2026-12-07, dash ask RmVf.

Rulings in ask RmVf: the young tier's cut stays as it is at 1e-3 although a single grain reaches
8× per resolved octave above the peak the cut assumes, so the cut also drops outlying grains of
an association (the far-arm dimming the owner saw when choosing 1e-3); the HII quad cap is
deleted; what is left goes to one backlog item; the idle draw at the `milky-way` pose and the
per-load ISM map go to the backlog; the direction cache stays parked.

Rulings in ask 99j5 (2026-12-08, after the review round): the per-load ISM map fix is its own PR;
the young disc fade's unscaled cut floor goes to the backlog; the young disc fade is computed
once, in the frame plan, and carried into the header; the driver's GPU-call counting (Task 0b's
instrument) is removed; the "Disc fade" and "Cut floor" sliders stay; the header packing test
pins the three renorm-range lanes.

## Parked and open

The 2 ms target is met at four of seven poses in the workbench's whole-frame figure (about
0.5 ms of which is not the field) and missed at close (2.47), in-disc (2.40) and sun-centre
(2.89). Every lever that keeps the picture is spent. What is left, with its measurements, is the
backlog item "Milky Way v2 field: the last millisecond"
(`docs/backlog/2026-12-07-milky-way-v2-field-last-millisecond.md`).

| branch (on origin) | commit | what it holds | what it needs |
| --- | --- | --- | --- |
| `parked/mw-perf-direction-cache` | `4f827679c` | cube maps round a still eye, workbench and app, on this branch's code | the owner's ruling: more care to integrate with the app (recorder path, gain octave at the 1e-3 floor) |
| `parked/mw-perf-grain` | `ea45d5d27` | Task 5, mipped star grain | a tuning round with the owner; the first follow-up PR |
| `parked/mw-perf-census` | `fec4b6dee` | fragment census and pass-ablation driver | the census to model the carve-edge cut |
| `parked/mw-perf-task2` | `7741a0e36` | per-instance work in flat varyings | nothing: costs 0.5-2 ms |
| `parked/mw-perf-task6` | `3918a0e64` | dust optical-depth floor | nothing: inert on top of the carve cut |

Findings that outlive this plan:

- Five flat interpolants per fragment cost more than one storage read.
- On Apple Silicon halving a target saves 26-61% of its cost, not 75%.
- The fluid ISM map differs per page load, so image comparisons run inside one load (toggle a
  knob), or with the ISM generator "none" where the dust tier is not the subject. Cause, found
  2026-12-08: `ismMapFluidVelocity.wesl` fills each tile's event list in thread-scheduling order
  and sums the kicks in that order. Sorting the list makes loads bit-identical (about 12 ms on
  an 80 ms rebuild); the fix is not in this plan.
- The app draws no v2 field within about 200 pc of the Sun or near the galactic centre, so the
  workbench's Sun and core poses are not app poses.
- The driver's `total (last)` drifts 1-2 ms above the first `total` at heavy poses; use the
  median of three first totals.

## Definition of Done

- `npm run galaxy-renderer:perf` exists and its pose links open the poses in the workbench.
- The Results table has a measured row per landed task.
- The owner has signed off the before/after pair of every pose for every landed task.
- Out of scope: making v2 the default. Multi-resolution routing and merged composites were
  measured and dropped (under 0.4 ms); the environment cache is parked.
