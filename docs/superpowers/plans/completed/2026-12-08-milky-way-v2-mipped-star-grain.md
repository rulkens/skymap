# Milky Way v2: mipped young-star grain

**Goal:** the young-star grain reads a baked, mean-1 mip chain at the level its screen footprint
asks for, saving about 0.65 / 0.4 / 0.8 ms at overview / edge-on / close, tuned with the owner
until the arms look right.

**Source:** Task 5 of [the v2 perf pass](2026-12-07-milky-way-v2-field-perf.md), built
on `parked/mw-perf-grain` (`ea45d5d27`). That commit sits on Task 1's code (pre-#1212), so it is
ported onto main, not merged. Picks the "Mipped star grain" row out of backlog item
[the last millisecond](../../../backlog/2026-12-07-milky-way-v2-field-last-millisecond.md).

**Spec:** none. Ground preparation: none needed, because the parked commit already found the
joints (bake, sampler, header lane) on the same structure main has.

## Hard constraint (owner, 2026-12-07): no visible texture repeat

The domain-warp fetch, its golden-ratio period (`STAR_GRAIN_WARP_SCALE`), the live warp
amplitude (`uniforms.perf.y`) and the half-tile offsets between octaves stay exactly as they are.
No step trades any of them for speed.

## Known look change, to tune

On the parked branch the arm speckle became smooth wisps and the tier read 11–18% brighter:

- **Wisps.** The footprint is `max(|dpdx|, |dpdy|)` of the sample point, so a thin splat at a
  grazing angle resolves to the mean much nearer than the old depth × pixel-angle weight did.
- **Brighter.** The chain is divided to mean 1; the old `pow` + `GAIN = 8` term averaged 0.85–0.9.

## File structure

- Modified: `src/services/gpu/shaders/milkyWay/field/hiiSplat/{starGrain,youngFragment,extrasFragment}.wesl`,
  `src/services/gpu/shaders/milkyWay/field/io.wesl`, `field/render/draw/drawHiiSplat.ts`,
  `field/data/{fieldCalibration,galaxyFieldStages.constants}.ts`, the stage types and
  `stages/utils/{syncField,fieldStageContext}.ts`, `field/utils/fieldFrameTextures.ts`,
  `field/header/@types/FieldHeaderInput.d.ts`, `fieldPerfKnockouts.ts`, `tools/galaxy-renderer/README.md`
- Created, under `src/layers/milkyWay/field/volumes/`: `data/starGrainVolume.constants.ts`,
  `render/{dispatch/dispatchStarGrain*,layouts,pipelines,textures}`,
  `render/jobs/bakeStarGrain.ts`, `utils/{starGrainTexture,starGrainGroups,starGrainLevelView}.ts`
  (the job and `render/uniforms/starGrainBakeUniforms.ts` moved there after the plan landed);
  shaders `starGrainBake.wesl`, `starGrainMips.wesl`
- Owner-requested workbench refactor: `tools/galaxy-renderer/src/ui/RenderSliderGroups`, the
  `RenderSlider{Spec,Group,Key}` types, `data/{perfSliderGroups,debugViewSliderGroups}.ts`; `PerfSection`
  and `DebugViewsSection` now render from those tables

## Tasks

### Task 1: port the parked commit onto main — `review: yes`

Contract, as `ea45d5d27` built it:

```ts
// render/jobs/bakeStarGrain.ts — one r16float 3D texture, full mip chain, every level mean 1.
// `stages/utils/startStarGrainBake.ts` re-bakes it when the contrast knob moves; a tap in starGrain.wesl is one fetch.
const bakeStarGrain: JobFn<FieldVolumesDef, [contrast: number, signal?: AbortSignal], void>;
```

```wgsl
// starGrain.wesl — per octave: level = log2(footprint texels) + log2(octave div);
// fetch only while level < resolvedLevel (the point's visible extent under two pixels).
fn starGrainFootprint(samplePoint: vec3<f32>) -> f32; // derivatives: call above any early return
```

- Port onto main's code (the #1212 renames, the split perf driver, `FieldHostTuning`), keeping
  the parked behaviour exactly; the driver's `grain off` knock-out goes in `fieldPerfKnockouts.ts`.
- [x] Ported; tests and typecheck green.
- [x] Interleaved A/B against main at the seven poses.
- [x] Shots at overview, edge-on, close: main vs ported, same ISM map.

### Task 2: tuning round with the owner — `review: no`

The tuning sliders (lod bias, footprint aniso, mean) are gone; the owner's values:

- Feature scale near 6, far 24 (both stay live knobs).
- Footprint aniso 0.4, frozen as `STAR_GRAIN_FOOTPRINT_ANISO` in `starGrain.wesl`.
- LOD bias 0 and mean 1: knobs deleted, the code folded away.
- `youngStars` values unchanged from the defaults.

- [x] Sliders in; the owner tunes per pose; values recorded here.

### Task 3: freeze, measure, prove no repeat — `review: yes`

- [x] The owner's values become constants (or the knob is deleted at its default); sliders gone.
- [x] A/B against main at the seven poses; the plan records the numbers.
- [x] A long young-star chain seen close, next to the same view at warp amplitude 0 (proof the
      view would show a repeat); the owner signs off each pose.
- [x] Backlog: the "Mipped star grain" row leaves the last-millisecond detail, and its index line
      stops naming it.

## Out of scope

- The fluid ISM map race (fixed since, in its own PR: the tile event list is sorted). Until
  it landed, shots could be compared only inside one page load.

## Definition of Done

- [x] Tests and typecheck green; CI green.
- [x] The owner signed off the look at every pose.
- [x] Measured saving recorded; no visible repeat shown.
- [x] `/comment-audit` over the branch; `/feature-done` run.

## Results

**Task 1 (2026-12-08), `fd6947517`.** Interleaved A/B against main at 2800×1800, ms per frame (stable
runs): overview 1.93 → 1.51, edge-on 1.97 → 1.72, close 2.48 → 2.00; in-disc, core and the Sun poses
unchanged (the young tier is faded there). The grain knock-out falls from 0.49 / 0.28 / 0.56 to
0.10 / 0.02 / 0.04 ms. Picture against main with the ISM map made identical (race patch applied
locally): mean change 0.27 / 0.05 / 1.8 of 255, frame 1–2% brighter; mid-distance arm speckle becomes
smooth wisps.

**Task 3 (2026-12-21), `9aed54387`, `7c81af132`.** Frozen values against main `65dfb2d06`, each
server on its own defaults, three interleaved rounds, ms per frame: overview 2.21 → 1.72, edge-on
2.23 → 2.05, close 2.73 → 2.42; in-disc, core and the Sun poses within ±0.09. Aniso costs little
up to 0.8 (+0.1 ms close over 0.65) and 0.4 more at 1.0; near 6 / far 24 / aniso 0.4 measured level
with near 5 / far 18 / aniso 0.65. The owner signed off close, closer-tilted and grazing views
against warp amplitude 0: no repeat. The bake's ~15 MB scratch (r32 levels + pack staging) is freed
after each bake; HII texture contrast stays tunable and re-makes it on a rebake.
