# Interstellar dust: data, Layer, stars Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development under the lean protocol in `docs/superpowers/conventions/sdd-execution.md`. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Edenhofer 2024 dust map as the `interstellarDust` Layer: extinction of stars and far objects, a glow view, and dereddened star catalogs.

**Architecture:** Three stacked PRs.
- **Data** bakes the dust as a `volume-pyramid/v2` field in pc.
- **Layer** adds the extinction march and the glow.
- **Stars** dereddens the star catalogs and makes the star shaders sample the extinction.

**Tech Stack:** Python (numpy, astropy, healpy), TypeScript, WebGPU, WESL, Vitest.

**Spec:** `docs/superpowers/specs/completed/2026-12-06-interstellar-dust-layer-design.md`.

## Global Constraints

- Branches stack:
  - **Data:** `dust-data`, off `dust-prep-volume-unit` (#1207).
  - **Layer:** `dust-layer`, off `dust-data`.
  - **Stars:** `dust-stars`, off `dust-layer`.
  - Each PR targets the branch below it. GitHub retargets it to main when the one below merges.
- Every implementer runs with `isolation: worktree`. The ignored inputs come as symlinks to the main checkout's `data/raw/`; never copy a multi-GB file.
- Move or rename files only with `npm run move-files`.
- One symbol per file in `utils/` and `@types/`; use `type`, never `interface`. Constant files follow their neighbours' names. Layer folders follow `src/layers/README.md`: no role folder at the Layer root.
- Comments explain why, within budget (`docs/superpowers/conventions/comments.md`).
- `npm run build-data-manifest` on a format-bump branch drops other prefixes from main's manifest. Bakes into a linked `public/data` write the union of the two manifests (memory: tools/infra landmines).

## Review Focus

1. **Axis order and frame of the baked cube.**
   - The `.npy` must use the layout `readNpySlab` and `readLevel` expect, the one `extractMcpmCube.py` writes.
   - Galactic +x points to the Galactic Centre and +z to the north Galactic pole.
   - A transposed cube still bakes without error and looks plausible, so the check is a known cloud at its known place: Ophiuchus at l ≈ 353°, b ≈ +17°, about 140 pc away.
2. **`nativePeak` must equal the f32 maximum of `_d1` exactly.** `buildVolumeBricks` throws otherwise.
3. **The 69 pc inner hole and the outside of the map's support** must be zero, not NaN.
4. **The view from Earth versus the bake:**
   - The GPU march reads L0 only inside the detail region and L1–L3 beyond it, but the bake integrates L0 everywhere.
   - Expect a small residual where the region doesn't reach. Visual check 1 judges it, and the Task 6 parity test pins the single-level case.
5. **The dust off, or the camera beyond the band:**
   - The extinction row isn't allocated, and every consumer draws its plain variant, with no extinction group.
   - Stars and galaxies must look exactly as they do today.

---

## Data PR (`dust-data`)

### Task 1: Extractor writes the 2 pc median pyramid inputs

review: yes (data correctness)

**Files:**
- Modify: `tools/volumes/extractDustCube.py` (rewrite), `tools/utils/io/rawDataRegistry.ts` (`edenhofer.cache-dir` description)
- Delete: `tools/utils/volume/logNormalMedian.ts` and its test. The median now lives in the extractor, its only user.

**Output (all in `data/raw/edenhofer/cache/`):**
- `edenhofer_median_d1.npy`: 1248³ float32, about 7.8 GB, in the layout `extractMcpmCube.py` writes.
- `edenhofer_median_d{2,4,8}.npy`: block means of `_d1`, mean first. These match the TS `blockMean2` exactly, so the pyramid levels are the block means of what the bricks hold.
- A closing table on stdout:
  - the exact f32 peak of `_d1`, as `repr` (it becomes `nativePeak`);
  - the voxel count below `ZERO_BELOW_RAW` (Task 2);
  - the count of all-zero 48³ bricks out of 26³;
  - the median at the Ophiuchus check point.

**Rules:**
- **Grid:** 1248 voxel centres per axis from −1247 to +1247 pc (`interp2box`'s `linspace` takes centres), galactic cartesian, Sun at the centre.
- **Median:** compute it per voxel from the interpolated mean and std, before any averaging: `mean / sqrt(1 + (std/mean)²)`, and 0 where mean is 0 (grill Q3). NaN becomes 0.
- **Memory:** load the HEALPix FITS once and reuse `interp2box.py`'s interpolation in-process, one x-slab at a time (x is the file's slowest axis). Its `get_sphere` re-reads 3 GB per call, so a per-slab subprocess is out. Write `_d1` through a memmap. No step holds more than one slab of mean + std.
- Run it with the project venv, as the module header says (`.venv/bin/python`). Keep the header in step with the new behaviour.

- [x] **Step 1:** Implement. Dry-run on a 96³ sub-box: `--sub-box 96`, a flag that exists only for the check, centred on the Sun. Print the table.
- [x] **Step 2:** Check that the sub-box `_d2` equals a TS `blockMean2` of its `_d1`, using a scratch script, not a committed test.
- [x] **Step 3:** Commit: `feat(dust): extractor writes the 2 pc log-normal median cube and its block means`.

### Task 2: The `edenhofer-dust` field row and its bake scripts

review: no (a data row and scripts)

**Files:**
- Modify: `tools/volumes/data/volumePyramidFields.ts`, `package.json` (scripts), `docs/DATA.md` (a dust paragraph beside the pyramid rows), `ATTRIBUTIONS.md` (the Edenhofer entry names the pyramid files)
- Create: `tools/volumes/data/dustZeroBelowRaw.ts`

```ts
// tools/volumes/data/dustZeroBelowRaw.ts — a voxel below this adds < 0.001 mag A_V across one 48-voxel brick at 2 pc
export const DUST_ZERO_BELOW_RAW = 0.001 / (2.8 * 48 * 2);   // ZGR23 per pc; ×2.8 ≈ A_V (dust README)
```

```ts
'edenhofer-dust': {
  id: 'edenhofer-dust',
  npy: { dir: 'edenhofer.cache-dir', stem: 'edenhofer_median' },
  nativePeak: /* the extractor's table, verbatim */,
  gridDims: [1248, 1248, 1248],
  unit: 'pc',
  voxelSize: 2,
  origin: [-1248, -1248, -1248],
  frame: 'galactic',
  dataBox: { originVox: [0, 0, 0], dims: [1248, 1248, 1248] },
  zeroBelowRaw: DUST_ZERO_BELOW_RAW,
},
```

- Scripts:
  - `build-dust`: `tsx tools/volumes/buildVolumePyramid.ts edenhofer-dust && npm run build-data-manifest`
  - `build-dust-bricks`: the same pattern, with `buildVolumeBricks.ts`
- The `id` stays a literal here. The Layer PR points it at the source row's `binBaseName`, as the mcpm row does.

- [x] **Step 1:** Add the row, the constant and the scripts. `npm run typecheck` and `npx vitest run tests/tools/volumes` pass.
- [x] **Step 2:** Commit: `feat(dust): edenhofer-dust pyramid field row and build-dust scripts`.

### Task 3: Bake and hand over the sync (controller)

- [x] Run the extractor on the full grid, then `build-dust` and `build-dust-bricks` with basisu 2.50.0. Write the manifest union.
- [x] Record in the PR body:
  - the file sizes per format;
  - the empty-brick fraction;
  - the Ophiuchus check value;
  - the peak.
- [x] Open the PR on `dust-prep-volume-unit`. Ask the owner to run `npm run sync-r2-secure` before the Layer PR deploys.

---

## Layer PR (`dust-layer`)

Rulings from ask SXKY:
- The extinction row is one `rgba32uint` texture: 14 slices at 8-bit log τ plus the full column at 16 bits.
- Band edges are static.

### Task 4: The extinction contract in core

review: yes (cross-Layer contract, WGSL)

**Files:**
- Create:
  - `src/data/rendering/extinctionTarget.ts`, `src/data/rendering/extinctionSlices.ts`, `src/data/rendering/extinctionBuildRv.ts`
  - `src/utils/rendering/extinctionKRgb.ts`
  - `src/services/gpu/shaders/lib/extinction.wesl`
  - `src/state/settings/core/extinctionSlice.ts`, `src/@types/settings/ExtinctionSettings.d.ts`
  - the zero placeholder texture, beside the region placeholder pattern in `volumeFieldRenderer.ts:43`
- Modify: `src/state/settings/coreSettingsSlices.ts`, `src/@types/settings/CoreSettingsState.d.ts`, `tests/state/settings/makeSettingsFixture.ts`, `packages/website/src/data/docsSettings.ts`

```ts
export const EXTINCTION_TARGET_ID = 'extinction';
export const EXTINCTION_SLICE_EDGES_PC: readonly number[];  // 14 geometric edges, 1 pc .. 12 500 pc; the full column is separate
export const EXTINCTION_TAU_MAX_SLICE = 12;                  // 8-bit code = round(255 · log1p(τ)/log1p(TAU_MAX_SLICE))
export const EXTINCTION_TAU_MAX_COLUMN = 30;                 // 16-bit code, same scale
export const EXTINCTION_BUILD_RV = 3.1;
export function extinctionKRgb(rv: number): Vec3;            // CCM89 A_λ/A_V at the sRGB primaries' effective wavelengths, k_V = 1
export type ExtinctionSettings = { readonly rv: number };    // settings.extinction, default EXTINCTION_BUILD_RV
```

```wgsl
// lib/extinction.wesl
fn extinctionBracket(eyeDistPc: f32) -> ExtinctionBracket  // { near, blend }: edge 0 the eye, 1..14 the slices, 15 the full column
fn extinctionTauIn(texel: vec4u, bracket: ExtinctionBracket) -> f32  // linear in distance between edges; the full column past the last edge
fn extinctionTauColumn(texel: vec4u) -> f32
fn extinctionT(tau: f32, kRgb: vec3f) -> vec3f             // exp(-tau · kRgb)
fn extinctionPack(taus: array<f32, 14>, column: f32, dither: f32) -> vec4u
```

- **Packing:** `.xyz` and the low half of `.w` hold the 14 bytes, nearest edge first. The high half of `.w` holds the 16-bit full column.
- **Encoding:** the encode adds `dither` in [−0.5, 0.5) before rounding, so 8-bit steps show as noise, not bands. The march passes its jitter-mask value.
- **Generated constants:** the WGSL edge and `TAU_MAX` constants are generated from the TS constants, as other shared constants are, and pinned by a parity test.

- [x] **Step 1:** Write the tests:
  - `extinctionKRgb` matches CCM89 at R_V 3.1 and 5.0, to 3 significant digits, at the chosen wavelengths. Cite CCM89 Table 3 in the test.
  - Edge and `TAU_MAX` parity between TS and WGSL.
  - A pack and unpack round trip through a TS port of the WGSL: τ is recovered within half a code step at 0, 0.1, 1 and 10, and the full column within 1e-3 relative.
  - τ through `extinctionBracket` + `extinctionTauIn` is monotone across the edges.
- [x] **Step 2:** The tests fail.
- [x] **Step 3:** Implement. The core settings slice follows `bloomSlice.ts`.
- [x] **Step 4:** Run `npx vitest run tests/data tests/utils tests/state tests/packages/website tests/conventions`.
- [x] **Step 5:** Commit: `feat(extinction): core contract — packed τ slices, CCM89 law, R_V setting`.

### Task 5: Layer skeleton, volume and detail region

review: yes (new Layer)

**Files:**
- Create:
  - `src/@types/data/volume/DustVolumeSourceEntry.d.ts`
  - `src/layers/interstellarDust/{layer,create,destroy,frame,visibility}.ts`
  - `sources/edenhofer-dust.ts`
  - `state/{slices,defaults}.ts` and `state/interstellarDust/{slice,initialState,selectors}.ts`
  - `@types/` for the Layer's own types
  - `volume/load/`: the pyramid slot, with the core `createDetailRegionHost` whose `attachOf` hands the texture to both renderers
  - `volume/plan/`: the region planner
- Modify:
  - `src/@types/data/SourceEntry.d.ts`
  - `src/compositions/{app,appSettingsSlices,appSources,appVisibility}.ts`
  - `tools/volumes/data/volumePyramidFields.ts`: the `id` from the source row's `binBaseName`

```ts
export type DustVolumeSourceEntry = SourceEntryBase & VolumeFieldDefaults & {
  readonly type: 'dustVolume';
  readonly binBaseName: string;
};
export type InterstellarDustSettings = {
  readonly enabled: boolean;              // the one show key (layerSwitchRows needs exactly one)
  readonly view: 'extinction' | 'glow' | 'density'; // only extinction marches and dims the stars
  readonly extinction: {
    readonly scale: number;               // render-target scale, default 2
    readonly densityScale: number;
  };
  readonly glow: VolumeFieldSettings;
  readonly density: VolumeFieldSettings;  // the glow's mapping through the cosmic web's palette
};
```

- **Visibility:** an outer band `[8 * KPC, 25 * KPC]`, as the starCatalog survey's, in Mpc, and no inner edge: the dust is live from the Sun (R15). Edges are static (SXKY).
- **March steps by tier:** in `extinction/data/`, beside the Layer's other tier tables, copying `densityMarchStepsByTier`'s shape.
- **Folders:** `volume/`, `extinction/`, `glow/`, each `<concern>/<role>/`.

- [x] **Step 1:** Write the tests:
  - The convention suite passes for the new folders.
  - `sourceRegistryCoverage`, `appSettingsSlices` and `appVisibility` pass.
  - A region-host test: one attached texture reaches both sinks.
- [x] **Step 2:** Implement. The Layer loads the pyramid and streams the region. It draws nothing yet.
- [x] **Step 3:** Commit: `feat(dust): interstellarDust Layer skeleton, pyramid and detail region`.

### Task 6: The extinction march

review: yes (shader, frame order)

**Files:**
- Create:
  - `src/layers/interstellarDust/extinction/{render,passes}/`: `dustExtinctionRenderer` and the `interstellar-dust-extinction` pass
  - `src/services/gpu/shaders/dustExtinction/{io,vertex,fragment}.wesl`
- Modify: `src/data/rendering/frameSections.ts`, `docs/RENDERER.md`

- **Target row:** declared in the Layer's `targets`: `{ id: EXTINCTION_TARGET_ID, format: 'rgba32uint', depth: null, scale: (s) => s.settings.interstellarDust.extinction.scale, allocateWhen: shown }`.
- **March:**
  - fullscreen on NEAR0, marching with `sampleVolume` (P2);
  - τ accumulates as `ρ · 2.8 · Δs_pc`, with Δs converted through `MPC_TO_PC`;
  - each code decodes as `expm1(code · log1p(peak)/255)`;
  - it packs through `extinctionPack` with the jitter value.
- **Frame order:**
  - The extinction render step goes before the `star-aggregates` step (`frameSections.ts:154`).
  - No fold (spec R14): nothing in the Layer PR samples the row; the star steps declare `samples` in the stars PR.

Runs after Task 8, whose `dustColumnTau` the parity test uses.

- [x] **Step 1:** Write the tests:
  - `checkFrameOrder` accepts the new order.
  - **View from Earth matches the bake:** a TS port of the march over a 2-brick fixture cube equals `dustColumnTau` (Task 8) from the Sun to each slice edge, within one 8-bit code step.
- [x] **Step 2:** Implement.
- [x] **Step 3:** Commit: `feat(dust): extinction march into packed τ slices`.

### Task 7: The glow and the UI

review: no (an existing renderer and panel rows)

**Files:**
- Create:
  - `src/layers/interstellarDust/glow/{render,passes}/`: a second `createVolumeFieldRenderer`, the `dust-glow` target at half resolution, and an additive upsample
  - the "dust" row in `packages/shared/src/data/volume/scalarFieldPalettes.ts` and the `ScalarFieldPaletteId` union (warm grey to amber)
  - `src/layers/interstellarDust/controls/ui/`: the two panel sections (one module, as galaxyCatalog's `controls/`)
- **SettingsPanel:** "Interstellar dust", with the Layer switch and the "View" select: Extinction (the default, the only view that dims), Glow or Density.
- **DebugPanel:** the same select over one setting, then only the selected view's sliders.
- **DebugPanel:**
  - the glow tuning row (density scale, intensity, contrast, trim, exposure);
  - the extinction density scale;
  - `extinction.scale`;
  - an R_V knob that writes `settings.extinction.rv`.
- Copy goes through the `copy` skill. Read `docs/superpowers/conventions/ui-ux.md` first.

- [x] **Step 1:** Implement, plus an interaction test for the two SettingsPanel checkboxes (per `ui-ux.md`).
- [x] **Step 2:** Commit: `feat(dust): glow view, palette and panel rows`.

### Task 8: The dust column at build time

review: yes (catalog science)

**Files:**
- Create: `tools/volumes/dust/dustColumnTau.ts`, and `tools/volumes/dust/readDustBricks.ts`

```ts
// τ_V of the in-box column from the Sun to posPc (galactic pc), or out to the box exit when the point lies beyond it
export function dustColumnTau(bricks: DustBricks, posGalPc: Vec3): number;
```

- **Source data:** the decoded r8 L0 bricks, with the same codes, decode and trilinear filter as the GPU march, stepped at 1 pc.
- **Frames:** equatorial positions convert to galactic through the transpose of `GAL_TO_EQ_MATRIX`.

- [x] **Step 1:** Write the tests:
  - `dustColumnTau` on a hand-built 2-brick fixture: a known column, a point inside the Sun's empty hole, and a point past the box.
- [x] **Step 2:** Implement.
- [x] **Step 3:** Commit: `feat(dust): in-box dust column at build time`.

Galaxy dereddening removed by owner ruling R13; the column stays for the stars PR.

### Task 9: Bake, measure, check (controller)

- [x] Write the manifest union.
- [x] Perf before and after:
  - the existing Milky Way poses, plus two new ones: the Sun looking at Ophiuchus, and 500 pc out;
  - give `PerfScenario` an optional `hash` so a pose runs with `renderer=v2` and the Layer on (fact-sheet G10);
  - budget: the march under 1.5 ms GPU at 1080p, medium tier;
  - report ms and fps. Neutral or negative evidence halts the landing.
- [x] The spec's visual checks 1–3 as dash checks, with the v2 Milky Way on.
- [x] Open the PR on `dust-data`.

## Stars PR (`dust-stars`)

Ruling from ask SXKY: both star builders deredden.

### Task 10: Dereddened Gaia in the TS builder

review: yes (catalog science)

**Files:** `tools/stars/buildStars.ts:237,265,277`, and a Gaia coefficient table with its citation

- **Gaia rows (main and GCNS):**
  - `G -= A_G` and `BP−RP -= E(BP−RP)`, with `A_G = τ_V · c_G` and `E(BP−RP) = τ_V · c_E`;
  - mean coefficients at `EXTINCTION_BUILD_RV`, from Gaia Collaboration, Babusiaux et al. 2018 (A&A 616, A10), Table 1, at the zero-colour limit;
  - applied before `absoluteMagnitude` and quantisation.
- **Hipparcos bright rows:** `Hp -= A_Hp` and `B−V -= τ_V / R_V`, before `bvToBpRp`.
- **Famous stars:** no change. Their absolute V is curated, intrinsic, and the runtime dims them (fact-sheet G12).
- **Colour floor:** the build logs the change in clamp count at the −0.6 floor. Over 0.1 % of stars, stop and report.

- [x] **Step 1:** Write the test: a fixture star behind a fixture cloud comes out brighter and bluer by exactly the coefficients.
- [x] **Step 2:** Implement, reusing `dustColumnTau` (Task 8).
- [x] **Step 3:** Commit: `feat(stars): Gaia and Hipparcos dereddened at build time`.

### Task 11: The same dereddening in `stars-rs`

review: yes (parity)

**Files:** `tools/stars-rs/src/` (a dust module reading the r8 L0 brick packs, plus the population step), `tools/stars-rs/README.md` (parity section)

- [x] **Step 1:** Write the test: the Rust and TS columns agree to 1e-4 at five fixture points, the TS values exported as a fixture file.
- [x] **Step 2:** Implement, applying the same coefficients at `population.rs:136-139`.
- [x] **Step 3:** Commit: `feat(stars-rs): dereddening matches the TS builder`.

### Task 12: Star shaders sample the extinction

review: yes (shader, bind groups)

**Files:**
- `starCatalogRenderer.ts:108`: a new group 3 holding the extinction view and its `kRgb` uniform
- `starCatalogPickRenderer.ts:47`: the same group
- `seededStars/render/starPointRenderer.ts` with `shaders/bodies/starPoints/vertex.wesl`: the extinction in group 1

- **Survey stars:** the vertex shader `textureLoad`s the star's texel and scales flux by the luminance of `extinctionT(extinctionTauIn(texel, extinctionBracket(|worldRelCam| · MPC_TO_PC)), kRgb)`. It tints by that value over its luminance.
- **Aggregates:** dim per fragment. A blob covers tens of px, so one sample at its flux centroid flattened the lanes inside it (lane-crop dimming std 0.056 against the leaves' 0.216). The vertex stage resolves the blob's distance bracket once (`extinctionBracket`: edge index plus blend) and hands it to `fsLinear` flat; the fragment loads its own texel (position over the low-res target's viewport), decodes two edges, and applies the Fog cap after the dust. Capture faces draw plain and take the kneed `fs`, which applies the cap undimmed. The group is VERTEX | FRAGMENT visible.
- **Pick:** draws the plain pipeline. The cropped pick view has no screen texel to read, and a billboard's size doesn't depend on its flux.
- **Frame order:**
  - the `star-aggregates` step and the hdr NEAR0 roster declare `samples: [EXTINCTION_TARGET_ID]`;
  - the `POST_LENSING` hdr NEAR0 line declares nothing. `expandFrameOrder`'s merge folds steps whose `samples` differ and gives the folded step their union, so the line still merges into the roster when no lens row runs.
- **When the dust is off:** the plain pipeline.
- **Capture steps:** declare nothing, so they stay undimmed (spec non-goal).

- [x] **Step 1:** Write the test: a TS port of the vertex flux term with τ = 0 gives today's flux, bit for bit.
- [x] **Step 2:** Implement.
- [x] **Step 3:** Commit: `feat(stars): star shaders dim and redden through the extinction slices`.

### Task 12b: The Milky Way glow takes the full column

review: yes (shader, bind groups)

Owner ruling, amending spec R14: the v1 and v2 glows dim and redden by the row's full column; galaxies and the cosmic web never.

**Files:**
- `services/gpu/passes/extinctedUpsample.ts` with `shaders/additiveUpsample/extinctedFragment.wesl`: the additive blit times `extinctionT(extinctionTauColumn(texel), kRgb)`, the extinction group in group 1
- `shaders/additiveUpsample/lowPass.wesl`: the 4-tap low-pass both upsample fragments share
- `layers/milkyWay/`: the extincted and plain upsamples and the survey and seeded star variants; `milky-way-upsample` (v1) and `milky-way-field` (v2) composite through the extincted upsample

- **Price:** one `textureLoad` and one `exp` per pixel per composite: once for v1, once per planned field target for v2 (up to four). One merged v2 composite would sum the targets in f32 before the single fp16 blend, so the glow would no longer be bit-identical outside the extinction view.
- **Frame order:** none. Both passes sit on the hdr NEAR0 roster, which already samples the row.
- **Outside the extinction view:** the glow draws the plain additive upsample, so it is bit for bit today's.

- [x] **Step 1:** Write the tests: both passes composite through their view's extinction group; their step samples the row; τ = 0 leaves the glow bit for bit.
- [x] **Step 2:** Implement.
- [x] **Step 3:** Commit: `feat(milkyWay): the glow dims by the dust's full column`.

### Task 13: Re-bake, check, land (controller)

- [x] Re-bake the stars with `build-stars` and `build-stars-rs`, after the dust bricks exist, and write the manifest union. (2026-12-25: `build-stars` re-baked and synced. `build-stars-rs` not run: it emits only v1 SKST, which no source reads; the owner ruled the Rust v2 port in its place, backlog "Port stars-rs to the v2 octree".)
- [x] Visual check 1, from Earth toward Ophiuchus, Taurus and Orion with the dust on: the sky must match today's. Run perf.
- [x] Open the PR on `dust-layer`. Ask the owner to run `npm run sync-r2-secure` before the deploy.

## Definition of Done

**Deliverables**
- [x] `edenhofer_median_d{1,2,4,8}.npy` come from the rewritten extractor. The `edenhofer-dust` pyramid and L0 bricks are under `volume-pyramid/v2/`.

- [x] The core extinction contract (Task 4), the `interstellarDust` Layer with its march and glow, the dereddened star bakes in both builders, the star shaders sampling the slices, and the Milky Way glow (v1 and v2) taking the full column. (The Rust builder dereddens and matches the TS column by fixture; its bake waits for the v2 port.)

**Observable behaviours**
- [x] Spec visual checks 1–3 pass with the v2 Milky Way on.
- [x] Perf: the march under 1.5 ms at 1080p, medium tier.

**Out of scope (Data PR)**
- [x] Any runtime code. The dust renders from the Layer PR on.
