# Interstellar dust Layer: design spec

Supersedes `2026-08-20-edenhofer-dust-volume.md` (deleted in this change; git history has it). Its grill decisions (`docs/grill-sessions/edenhofer-dust-volume-2026-08-19.md`, Q1–Q11) still hold where nothing below replaces them. Rulings of 2026-12-06 are cited as "R1".."R13".

## What it is

The Edenhofer et al. 2024 3D dust map (A&A 685, A82; Zenodo [10.5281/zenodo.8187943](https://doi.org/10.5281/zenodo.8187943), CC-BY 4.0) as a new Layer, `interstellarDust`:

- **Extinction.** The dust dims and reddens what lies behind it: the Gaia stars per star, and galaxies, the cosmic web and the Milky Way glow as one full column.
- **Glow.** An emissive view of the same field, so its 3D shape shows against empty sky.
- **Dereddened stars.** Gaia brightnesses lose the Sun-side dust at build time, so runtime extinction is never applied twice.

Every visual check runs with the v2 Milky Way on (`renderer` = v2); v2 stays non-default.

## Rulings (2026-12-06)

| # | Ruling |
|---|---|
| R1 | Extinction as depth slices: optical depth at fixed eye distances, sampled per consumer |
| R2 | Gaia dereddened at build time |
| R3 | L0 bricks at 2 pc (1248³); L1–L3 at 4/8/16 pc |
| R4 | v2 analytic dust left alone. No carve now; the two overlap near the Sun while both are on |
| R5 | Glow view ships now |
| R6 | Prep refactors as their own PRs, first |
| R7 | Far objects take one multiply fold, drawn before the stars |
| R8 | Dereddening integrates the baked 2 pc cube, the field the runtime marches |
| R9 | Ground-check shape signed off (3 prep commits, core extinction contract, data-only star change) |
| R10 | ~~Volumes stay in Mpc~~, superseded by R12 |
| R11 | Layer `interstellarDust`; R_V stays tunable at runtime (grill Q5 holds); the spec rides prep PR P1 |
| R12 | Every volume declares its length unit (Mpc down to µm): prep PR P4; `volume-pyramid/v2` and SCFD v4; placement for volumes below about 1 km waits in the backlog |
| R13 | Galaxy surveys are not dereddened; the fold dims them on top of their observed magnitudes |

## Ground preparation

Signed off 2026-12-06 (R9). Each prep is its own PR, pixel-identical, sequenced first (R6).

| Prep | Bolt-on it removes | Blockers today |
|---|---|---|
| **P1** Detail region + planner move to core, generic over the field id | Host and planner loop over `COSMIC_WEB_DENSITY_SOURCE_ROWS` and read `settings.cosmicWebDensity` | `detailRegion/load/createDetailRegionHost.ts:28`, `detailRegion/plan/detailRegionPlanner.ts:20,27,31`, `@types/DetailRegionDeps.d.ts:7,9` |
| **P2** Coarse + region sampling moves into `shaders/lib/volumeSample.wesl` | A second march would copy `regionSpan`, the shell logic and the LOD maths | `scalarVolume/fragment.wesl:44,74-114` |
| **P3** One generic colour-sample joint on frame steps | A second purpose-named joint (`extinction?`) beside `mask?` | `FrameStep.d.ts:37`, `SlabView.d.ts:40`, `sampledMaskFor.ts` |
| **P4** Each volume declares its length unit (R12) | A pc-scale field written as `2e-6` Mpc, and no path to smaller scales | `VolumePyramidSidecar.d.ts:8,10`, `scalarFieldFormat.ts:24-40` |

### P1: detail region in core

```ts
// before: src/layers/cosmicWebDensity/detailRegion/@types/DetailRegionDeps.d.ts
readonly renderer: VolumeFieldRenderer<CosmicWebDensityFieldId>;
readonly id: CosmicWebDensityFieldId;
// after: src/services/loading/volume/detailRegion/@types/… (core)
export type DetailRegionDeps<Id extends string> = {
  readonly renderer: VolumeFieldRenderer<Id>;
  readonly id: Id;
  // …unchanged
};
```

- **The region feeds sinks, not a renderer.** Today `DetailRegionDeps.renderer` commits the region texture into one `VolumeFieldRenderer`. The dust Layer needs one region feeding two renderers (glow and extinction), so the dep becomes `attach: (texture: GPUTexture | null) => void`. cosmicWebDensity passes `(t) => renderer.attachRegion(id, t)`; the dust Layer passes a fan-out to both of its renderers.
- Host: `createDetailRegionHost<Id>({ rows: readonly { id: Id; binBaseName: string }[], … })`.
- Planner: `createDetailRegionPlanner<Id, K extends ShowKey>({ name, fade, rows, wantedOf(state, id), targetScale, bricksByTier })`. Each Layer passes its own rows, settings reader and fade key.
- `deriveVolumeLiveness`, the `clampVolume*` helpers and `densityFadeOpacityOf` stay in cosmicWebDensity: the planner takes a `wants` predicate instead. They move to core in the feature PR, when the dust Layer becomes their second user.
- Run `npm run move-files` with a manifest; the tests move with it.
- Stays in cosmicWebDensity: sources, slice, UI, the SCFD path, `cosmicWebDensityTargetScale` (still pinned by path in `tests/packages/website/docsRenderingFacts.test.ts`).

### P2: the sampling lib

`volumeSample.wesl` exports `regionSpan`, `volumeLodOffset` and `sampleVolume(…) -> VolumeSample { value, level }` (the region read inside the settled box, the base read outside, mixed in a fading shell). `scalarVolume/fragment.wesl` keeps its loop, transfer, palette and blend. Output stays bit-identical; the parity test is the existing volume renderer test.

### P3: generic colour sample

```ts
// before
mask?: MaskSampleSource;                       // FrameStep
readonly sampledMask?: SampledMask;            // SlabView
// after
samples?: readonly string[];                   // rows this step's passes read as textures
readonly sampledColour: (row: string) => GPUTextureView | null;
```

- `null` unless the row was written earlier **in this view**. The mask's frame-wide `rendered` set becomes per view, since the extinction row is rewritten per view (dome faces).
- `checkFrameOrder`'s write-before-read check moves from `mask` to every `samples` entry.
- Its one user, `frameSections.ts:376`, becomes `samples: ['dome-occlusion']`.

### P4: a length unit per volume (R12)

```ts
// packages/shared/src/@types/data/volume/VolumeUnit.d.ts
export type VolumeUnit = 'Mpc' | 'kpc' | 'pc' | 'au' | 'km' | 'm' | 'mm' | 'um';
// packages/shared/src/data/volume/volumeUnitToMpc.ts — the one conversion table
export const VOLUME_UNIT_TO_MPC: Readonly<Record<VolumeUnit, number>>;
```

- **Pyramid sidecar:** `voxelMpc` and `originMpc` become `unit`, `voxelSize` and `origin` (in that unit). The folder bumps to `volume-pyramid/v2` (`VOLUME_PYRAMID_DATA_PREFIX`, `dataFamilies.ts:45,53`). MCPM and 2MRS are rebuilt into v2 (`build-mcpm`, `build-mcpm-bricks`, `build-2mrs`, `build-2mrs-bricks`, on the owner's machine) and re-synced. Level and brick bytes are unchanged.
- **SCFD v4:** a `unit` byte at offset 76 (an id into a `VOLUME_UNIT` order table), taken from the reserved bytes, which shrink to 77..95. `voxel_size` and `origin` are in that unit. v3 files are rejected with the usual "regenerate" error.
  - Writers: `buildFlowField`, `buildRhizomeVolume` (polyphorm and workbench promote), `buildScalarVolumeFixture`, and the workbench's in-browser `exportScfd`.
  - Re-bakes: `flowfield`, `cf4_density`, `mcpm-workbench`, polyphorm 2MRS.
- **Runtime:** each loader (`loadVolumePyramid`, `loadScfdVolume`, `flowFieldFetcher`) converts once through `VOLUME_UNIT_TO_MPC` into the Mpc placement the renderers already take. No renderer or shader changes; the march only uses ratios.
- **The old dust SCFD path goes in P4**, not in the data PR: `buildDustVolume.ts`, its two tests, the three `edenhofer-dust-*.scfd` files and their `dataFamilies.ts:38` regex. v4 would make those files unreadable anyway.
- **Not in P4:** placement relative to the camera for volumes below about 1 km. At Earth's distance from the origin, f32 Mpc positions resolve to about 9 km. That gets a backlog line and comes with the first such volume.
- **Deploy:** the data (v2 pyramid, v4 SCFDs) syncs to R2 before the app deploys, the usual lockstep.

## Data

### Field row (tools)

```ts
// tools/volumes/data/volumePyramidFields.ts
'edenhofer-dust': {
  id: 'edenhofer-dust',
  npy: { dir: 'edenhofer.cache-dir', stem: 'edenhofer_median' },
  nativePeak: /* from the extractor's table */,
  gridDims: [1248, 1248, 1248],
  unit: 'pc',
  voxelSize: 2,
  origin: [-1248, -1248, -1248],
  frame: 'galactic',
  dataBox: { originVox: [0, 0, 0], dims: [1248, 1248, 1248] },
  zeroBelowRaw: /* picked from the histogram, see below */,
},
```

- **Box:** ±1248 pc, centred on the Sun. The map reaches 1250 pc, so the crop loses 2 pc at each face.
- **Statistic:** the log-normal median from mean and std, per voxel, before any averaging (grill Q3), computed in the extractor.
- **Levels:** `_d1` (1248³ f32, 7.8 GB) plus block means `_d2/_d4/_d8`. Mean first, log second, as for MCPM.
- **Extractor:** `extractDustCube.py` runs `interp2box.py`'s interpolation in-process per 8-row x-slab (x is the file's slowest axis, so a slab is one contiguous write), so no step holds more than one slab of mean+std, and writes the four `.npy` files with a closing table (peak, occupancy).
- **`zeroBelowRaw`:** the threshold under which a voxel adds less than 0.001 mag of A_V across a whole brick. Dust lives mostly within |z| < 300 pc, so most bricks are expected empty. The table reports the real count.
- **Bake:** `npm run build-dust` (pyramid) and `build-dust-bricks` (L0), both through the existing `buildVolumePyramid`/`buildVolumeBricks`.

### Docs

The `edenhofer.cache-dir` registry line names the per-tier cubes; it now names the `_d1.._d8` files. `docs/DATA.md:47,57,208` change to describe the pyramid. The old SCFD path is already gone in P4.

## Runtime

### Layer shape

`src/layers/interstellarDust/`, modelled on cosmicWebDensity:

```
layer.ts  create.ts  destroy.ts  frame.ts  visibility.ts
sources/edenhofer-dust.ts           DustVolumeSourceEntry row
load/                               pyramid slot + core detail region host (P1)
extinction/  render/ passes/        march → extinction row; fold pass
glow/        passes/                second volumeFieldRenderer instance → dust-glow row + additive upsample
state/  ui/  @types/
```

- **Source type:** `DustVolumeSourceEntry` is a new variant in the `SourceEntry` union (`type: 'dustVolume'`). It carries `VolumeFieldDefaults` for the glow and the pyramid `binBaseName`.
- **Frame:** `FRAME_TO_WORLD.galactic` already holds the real GAL→EQ rotation.

### The extinction contract (core)

```ts
// src/data/rendering/extinctionTarget.ts
export const EXTINCTION_TARGET_ID = 'extinction';
// src/data/rendering/extinctionSlices.ts — fixed, view-independent edges
export const EXTINCTION_SLICE_EDGES_PC: readonly number[];  // 14 geometric edges, 1 pc .. 12 500 pc; past the box exit τ is constant
export const EXTINCTION_TAU_MAX_SLICE = 12;                  // 8-bit log1p scale
export const EXTINCTION_TAU_MAX_COLUMN = 30;                 // 16-bit full column, the fold's input
// src/data/rendering/extinctionBuildRv.ts — the R_V the star bake dereddens with
export const EXTINCTION_BUILD_RV = 3.1;
// src/utils/rendering/extinctionKRgb.ts — CCM89 A_λ/A_V per channel, k_V = 1
export function extinctionKRgb(rv: number): Vec3;
```

```wgsl
// src/services/gpu/shaders/lib/extinction.wesl
fn extinctionTauAt(texel: vec4u, eyeDistPc: f32) -> f32
fn extinctionTauColumn(texel: vec4u) -> f32
fn extinctionT(tau: f32, kRgb: vec3f) -> vec3f   // exp(-τ · kRgb)
```

- **Texture (ask SXKY):** one `rgba32uint` 2d texture. It holds 14 slices of τ_V at 8-bit log scale, at geometric edges from 1 pc to 12.5 kpc, plus the full column at 16 bits, which the fold reads. One colour attachment, so no executor change. The encode is dithered with the march jitter, so 8-bit steps show as noise, not bands.
- **Why fixed edges:** consumers need no slice uniform; the edges are WGSL constants generated from the TS constants and pinned by a parity test.
- **Stored value:** cumulative optical depth τ_V, not transmittance. It's monotone in distance, so linear interpolation between edges is sound. Past the last edge it clamps to the full column.
- **R_V is tunable at runtime (R11, grill Q5).** It's a core setting, `settings.extinction.rv`, defaulting to `EXTINCTION_BUILD_RV`. It's core, not dust-Layer, because star consumers read it and Layers don't read each other's slices. Each consumer packs `extinctionKRgb(rv)` into its own uniform per frame, so the law has one TS home and WGSL only multiplies. The DebugPanel knob sits in the dust Layer's debug section and writes the core setting.
- **The R_V trade:** with τ_V defined as A_V (`k_V = 1`), changing R_V shifts the reddening hue, not the grey dimming. The view from Earth matches the catalog exactly only at the build value; the knob explores the law away from it. The bake records its R_V in the data manifest.
- **Who declares the row:** the dust Layer declares it in its `targets`, `allocateWhen` the Layer is shown, at `scale: settings.interstellarDust.extinctionScale` (default 2). Core owns only the id, the layout constants and the WGSL.
- **When the dust is off:** `sampledColour(EXTINCTION_TARGET_ID)` returns `null`, so consumers bind a core 1×1×4 placeholder with τ = 0. Consumer code doesn't branch.
- **Size:** 960×540×16 B ≈ 8.3 MB at 1080p, scale 2. No hardware filtering: stars `textureLoad` their texel, and the fold does a 4-tap bilinear read by hand.

### The extinction march

- A new renderer, `dustExtinctionRenderer`. It's a fullscreen pass on NEAR0 into `extinction`, through 4 colour attachments (one per layer view, `layerViewOf`).
- It walks the eye ray through the cube with `sampleVolume` (P2). τ_V accumulates as `ρ_ZGR23 · 2.8 · Δs_pc` (the README's ×2.8 ≈ A_V), and the running τ is written at each slice edge it crosses.
- Units: path length comes out of the march in Mpc and is converted with `MPC_TO_PC` (`src/data/scaleUnits.ts`), because the density is per pc.
- Codes decode as `expm1(code · log1p(peak) / 255)`. Trilinear filtering of log codes biases column density slightly low; accepted, and the build integrates the same decoded codes (R8), so the bias cancels from Earth.
- Step count by tier, like `densityMarchStepsByTier`. The jitter mask is shared with the glow.
- Frame step: `{ kind: 'render', target: 'extinction', slab: NEAR0, passes: ['interstellar-dust-extinction'] }`, before the hdr NEAR0 step.

### The fold (R7)

- A pass of the dust Layer, `interstellar-dust-fold`, in the hdr NEAR0 step, after `stellar-streams` and before `light-time-spheres`. `local-bubble` (additive, so its order among additive passes is free) moves after the fold: the bubble shell sits in front of most of the dust.
- It's fullscreen: it reads the last slice, outputs `exp(-τ_full · k_rgb)`, and blends with `srcFactor: 'dst', dstFactor: 'zero'`.
- Everything drawn before it (galaxies, cosmic web, v2 glow, v1 disc) takes the full column. Everything drawn after is dimmed per source or not at all.
- New handle: `createExtinctionFold` beside `additiveUpsample.ts`. It has its own shader, not an upsample, because it computes `exp` from τ.
- The hdr NEAR0 step declares `samples: [EXTINCTION_TARGET_ID]`.
- The fold also dims v2 field emission that sits in front of the dust: the glow from within ~1 kpc of the Sun, small next to the disc behind. Accepted.
- **Far catalogs keep their cataloged brightness (owner, 2026-12-06).** SDSS, GLADE and Milliquas store observed magnitudes, so the fold dims them a second time by the in-box column. That column is small at the high latitudes where most survey galaxies sit. Accepted rather than re-baking the galaxy catalogs.

### Star consumers

| Consumer | Change |
|---|---|
| `starCatalog` survey + aggregates (`starCatalogRenderer.ts:108`) | Group 3 gets the extinction view + sampler. The vertex shader scales flux by the luminance of `extinctionT(uv, |worldRelCam|·MPC_TO_PC)` and tints by its ratio. Aggregates sample at their flux centroid |
| `starCatalog` pick pipeline (`starCatalogPickRenderer.ts:47`) | Same group, same function: picked size follows drawn size |
| Famous stars (`shaders/bodies/starPoints/vertex.wesl`) | Same function, in its group 0 |

- Capture steps (dome sky, black-hole cubemap) declare no samples, so captured stars stay undimmed. That's a gap, listed in non-goals.

### Glow (R5)

- A second `createVolumeFieldRenderer` instance (additive, palette LUT), drawn on NEAR0 into its own `dust-glow` row (half-res) and added to HDR with `createAdditiveUpsample` before the fold.
- It reads the same pyramid texture and the same detail region as the extinction march. The volume streams once.
- Off by default. The palette is a new `ScalarFieldPaletteId` row ("dust": warm grey to amber).

### Dereddening (R2, R8)

- **Where it runs:** at build time in `tools/stars/buildStars.ts:237,265,277` and `tools/famous/buildFamousStars.ts`. Subtract A_G and E(BP−RP) from G and BP−RP before `absoluteMagnitude` and quantisation. No format change; this is a re-bake.
- **The column:** `starDustColumn(posPc) -> τ_V`, a TS integrator over the decoded r8 L0 bricks: the same codes, decode and trilinear filter as the GPU path, stepping from the Sun to the star.
- **The law:** A_V = τ_V, at `EXTINCTION_BUILD_RV`. Take A_G/A_V and E(BP−RP)/A_V from a published Gaia extinction law (cite it in the code; the dust README gives only ×2.8 ≈ A_V). Use mean coefficients, not colour-dependent ones; the colour-dependent law is a non-goal.
- **Stars past 1.25 kpc:** only the in-box column is removed.
- **Colour floor:** dereddening moves BP−RP bluer. The build already logs clamp counts at the −0.6 floor; if the count grows by more than 0.1 % of stars, widen the colour LUT as its own change.
- **Data PR order:** the star re-bake needs the dust bricks, so `build-stars` runs after `build-dust-bricks`. The manifest records the dust hash.

## Fade bands

From grill Q8, unchanged in intent. They live in `interstellarDust/visibility.ts`, Layer-owned, so the old "Prep 1" is gone.

- **Outer:** full while the camera is within 8 kpc of the Sun, gone by 25 kpc. It matches Gaia's crossfade, so the measured stars and their measured dust arrive together.
- **Inner:** full above 1 pc, gone below 0.1 pc. At planetary zoom nothing marches. The extinction row isn't allocated, so stars get the τ = 0 placeholder, which is right at that scale.
- The edges are static data, like every other Layer's (ask SXKY).

## UI

Q7's split:

- **SettingsPanel:** an "Interstellar dust" section with two checkboxes, the Layer on/off and "Show glow".
- **DebugPanel:** the glow tuning row (density scale, intensity, contrast, trim, exposure; the palette is fixed), the extinction density scale, `extinctionScale`, march steps and R_V.

Copy goes through the `copy` skill.

## Performance

Measure before and after with `npm run perf` at the existing Milky Way poses plus two new ones (the Sun looking at Ophiuchus; 500 pc out). Report ms and fps per target.

Budget: the march plus the fold must stay under 1.5 ms GPU at 1080p, medium tier, inside the box. Over budget, the levers in order are extinction scale 3, fewer steps, or skipping the march when the eye ray misses the box. Neutral or negative evidence halts the landing.

## Testing

Only what can break unnoticed:

- Slice-edge TS ↔ WGSL parity. `extinctionKRgb` against published CCM89 values at R_V 3.1 and 5.0.
- `starDustColumn` against a hand-built 2-brick fixture: a known column, the Sun-hole case, a star past the box.
- **The view from Earth reproduces the catalog, at the slice edges:** `starDustColumn` from the Sun to a point on an edge equals the march's slice value for a fixture cube, through a GPU-free WGSL-semantics port. If that port is impractical, a single headless shot comparison takes its place. A star between two edges gets τ interpolated linearly, so a cloud lying between the edges shows as a small residual from Earth. That trade is set by the slice count.
- Detail-region host and planner tests, moved and made generic in P1.
- `checkFrameOrder` rejects a `samples` entry that no earlier line writes (P3).

## Visual checks

All shots run with the v2 Milky Way on, as on/off pairs:

1. From Earth toward Ophiuchus / Sco-Cen, Taurus and Orion: the sky must match today's with the dust on, per R8.
2. 500 pc out, looking back through the Radcliffe Wave: extinction, then glow.
3. Face-on above the disc, and edge-on from outside: where the fold meets the v2 disc.

## Non-goals

- Carving the v2 analytic dust near the Sun (R4; backlog line).
- Extinction in capture faces (dome sky, black-hole cubemap).
- Colour-dependent extinction coefficients per star.
- The Earth-sky extinction panorama (backlog, unchanged).
- Samples-based products, the 2 kpc edition, filling the 69 pc hole (grill Q3/Q4).
- Dust scattering or emission physics; the glow is a visual aid.

## PR sequence

1. **P1** detail region to core.
2. **P2** sampling lib.
3. **P3** generic colour sample.
4. **P4** a length unit per volume: pyramid v2, SCFD v4, re-bakes, and the old dust SCFD path deleted.
5. **Data:** extractor + `build-dust` / `build-dust-bricks`; R2 rows. Needs P4.
6. **Feature:** the Layer (pyramid, region, extinction contract + march, fold, glow, UI). Stars untouched.
7. **Feature:** star dereddening re-bake together with the star-shader extinction. Both land in one PR, so no build leaves the stars dimmed twice.

Steps 1–4 are pixel-identical; 6 and 7 each get a perf run and a visual-check set.
