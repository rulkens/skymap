# Interstellar dust: prep refactors (P1–P4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development under the lean protocol in `docs/superpowers/conventions/sdd-execution.md`. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four pixel-identical refactors that give the interstellar dust Layer the joints it needs. Each ships as its own PR.

**Architecture:**
- **P1:** the detail region (L0 brick streaming) leaves the cosmicWebDensity Layer for core, generic over the field id, and lends its texture to sinks rather than one renderer.
- **P2:** the coarse + region sampling leaves the scalar-volume march for a shader lib.
- **P3:** the dome-only `mask` colour-sample joint on frame steps becomes one generic `samples` joint, tracked per view.
- **P4:** every volume declares its length unit: `volume-pyramid/v2` sidecars and SCFD v4. Loaders convert to Mpc once.

**Tech Stack:** TypeScript, WebGPU, WESL (`weslStaticPlugin`), Vitest.

**Spec:** `docs/superpowers/specs/completed/2026-12-06-interstellar-dust-layer-design.md`, section "Ground preparation".

## Global Constraints

- All four PRs are behaviour- and pixel-identical. No visible change, no perf change.
- Move or rename files only with `npm run move-files -- --manifest <moves.json>` (`--dry` first), never `git mv`. Exit 1 means the moves are already written: fix each finding, grep for the old path, don't re-run.
- Core never imports `src/layers/` (`tests/conventions/layerImportBoundary.test.ts`).
- One symbol per file in `utils/` and `@types/`; `type`, never `interface`; constants in `src/data/`, one per file, named `<camelCase>.ts` as the neighbours are.
- Comments explain why, within budget (`docs/superpowers/conventions/comments.md`).
- Branches:
  - **P1:** `worktree-edenhofer-dust-volume`. The spec, the deleted August spec, the roadmap pointer and the backlog line ride it as the first commit.
  - **P2:** `dust-prep-volume-sample`, off `origin/main`.
  - **P3:** `dust-prep-colour-samples`, off `origin/main`.
  - **P4:** `dust-prep-volume-unit`, off `origin/main` **after P1 merges**. It edits `createDetailRegion.ts` and `detailRegionDraw.ts`, which P1 moves.
  - Each implementer runs with `isolation: worktree`. P1–P3 touch disjoint files and run in parallel.

## Review Focus

1. **A dome rig with several views.** P3's per-view tracking must return `null` for a row written only in another view, and the dome-occlusion overlays must still get their mask.
2. **cosmicWebDensity at all three tiers after P1:** K changes rebuild the region, a field toggled off drops its region, and the fade still runs. The existing host and planner tests pin this and must move unchanged in intent.
3. **The fading shell after P2:** `REGION == 2` reads both region and base and mixes. Bit-identity must hold for variant 2, not only for 1.
4. **`showLevels` (`LEVELS` override) after P2.** The level tint path reads the same `level` the lib now returns.
5. **A capture step after P3.** Capture rosters carry no sample marker, so a capture step never resolves samples (`executeFrame.ts:265-270` comment).

---

## P1: detail region to core

### Task 0: Commit the spec

**Files:**
- Create: `docs/superpowers/specs/2026-12-06-interstellar-dust-layer-design.md` (already written)
- Delete: `docs/superpowers/specs/2026-08-20-edenhofer-dust-volume.md` (already staged)
- Modify: `packages/website/src/data/roadmap.ts`, `docs/BACKLOG.md` (already edited)
- Add: `docs/superpowers/plans/completed/2026-12-06-interstellar-dust-prep.md` (this plan)

- [x] Commit: `docs(dust): interstellar dust Layer spec + prep plan`. No test.

### Task 1: Make the detail region generic over its field id, in place

**Files:**
- Modify: `src/layers/cosmicWebDensity/detailRegion/@types/{DetailRegionDeps,DetailRegionHost,DetailRegionHostDeps,DetailRegionFrame,HostedDetailRegion}.d.ts`
- Modify: `src/layers/cosmicWebDensity/detailRegion/load/{createDetailRegion,createDetailRegionHost}.ts`
- Modify: `src/layers/cosmicWebDensity/detailRegion/plan/detailRegionPlanner.ts` (becomes `createDetailRegionPlanner.ts`; rename with `npm run move-files`)
- Modify: `src/layers/cosmicWebDensity/{create,layer}.ts`, `src/layers/cosmicWebDensity/@types/CosmicWebDensityRuntime.d.ts`
- Test: `tests/layers/cosmicWebDensity/detailRegion/load/{createDetailRegion,createDetailRegionHost}.test.ts`, `tests/layers/cosmicWebDensity/detailRegion/plan/detailRegionPlanner.test.ts` (rename to match), `tests/helpers/frame/makeRenderFrameFixture.ts`

**Interfaces (Produces):**

```ts
export type DetailRegionDeps<Id extends string> = {
  readonly device: GPUDevice;
  /** Where the region lends its texture; null before it frees it. Replaces `renderer`. */
  readonly attach: (texture: GPUTexture | null) => void;
  readonly requestRender: () => void;
  readonly id: Id;
  readonly binBaseName: string;
  readonly bricksPerAxis: number;
};

export type DetailRegionHostDeps<Id extends string> = {
  readonly device: GPUDevice;
  readonly requestRender: () => void;
  readonly rows: readonly { readonly id: Id; readonly binBaseName: string }[];
  readonly attachOf: (id: Id) => (texture: GPUTexture | null) => void;
};
export function createDetailRegionHost<Id extends string>(deps: DetailRegionHostDeps<Id>): DetailRegionHost<Id>;

export function createDetailRegionPlanner<Id extends string, K extends ShowKey>(deps: {
  readonly name: string;                 // 'cosmic-web-density-region' for the incumbent
  readonly fade: K;
  readonly rows: readonly { readonly id: Id }[];
  readonly host: () => DetailRegionHost<Id>;
  /** True when this field wants a region this frame (opacity, intensity, committed slot, storage). */
  readonly wants: (id: Id, state: PassState, snapshot: FrameSnapshot, fade: FadeOf<K>) => boolean;
  readonly targetScale: number;
  readonly bricksByTier: Readonly<Record<Tier, number>>;
}): Extract<FrameContentPlanner<DetailRegionFrame<Id>, K>, { scope: 'once' }>;
```

- `DetailRegionHost<Id>` and `DetailRegionFrame<Id>` take the same `Id` parameter wherever they used `CosmicWebDensityFieldId`.
- Use the exact `FadeOf`/`PassState`/`FrameSnapshot`/`Tier` types the current planner's `plan(snapshot, views, state, fade)` signature resolves to (`detailRegionPlanner.ts:16-23`). The names above stand for those types.
- cosmicWebDensity wires the incumbent:
  - `attachOf: (id) => (t) => renderer.attachRegion(id, t)`.
  - `wants` is the filter at `detailRegionPlanner.ts:27-32` moved into `create.ts`, or a cosmicWebDensity-local helper.
  - It keeps `COSMIC_WEB_DENSITY_TARGET_SCALE` and `DENSITY_REGION_BRICKS_BY_TIER`.

- [x] **Step 1:** Update the moved and renamed tests to construct the host and planner through the new deps. Keep every existing assertion. Add one test: `createDetailRegionHost lends its texture to the field's attach sink, and nulls it before destroy`. It asserts the sink sees `[texture, null]` in order over one region lifetime.
- [x] **Step 2:** `npx vitest run tests/layers/cosmicWebDensity/detailRegion` fails on the new deps.
- [x] **Step 3:** Implement the generic types, host and planner factory, and rewire `create.ts`/`layer.ts`. No file under `detailRegion/` may import from `../../sources/`, `../../densityCubes/` or `../../@types/CosmicWebDensity*` afterwards.
- [x] **Step 4:** `npx vitest run tests/layers/cosmicWebDensity tests/services/engine` passes. `grep -rn "cosmicWebDensity\|COSMIC_WEB\|CosmicWebDensity" src/layers/cosmicWebDensity/detailRegion` prints nothing.
- [x] **Step 5:** Commit: `refactor(volume): detail region generic over field id, lends texture to a sink`.

### Task 2: Move the detail region into core

**Files:** every file in `src/layers/cosmicWebDensity/detailRegion/` and its test mirror. Destinations:

| From (`src/layers/cosmicWebDensity/detailRegion/`) | To |
|---|---|
| `load/*.ts` | `src/services/loading/volume/detailRegion/load/` |
| `plan/*.ts` | `src/services/loading/volume/detailRegion/plan/` |
| `utils/bricksOf.ts` | `src/utils/volume/bricksOf.ts` |
| `data/*.ts` | `src/data/volume/` (same file names) |
| `@types/*.d.ts` | `src/@types/loading/volume/detailRegion/` |

- [x] **Step 1:** Write `moves.json` (the scratchpad is fine) with one `{ "from", "to" }` per file. Run `npm run move-files -- --manifest <moves.json> --dry`, then without `--dry`. The tool drags the `tests/` mirror along.
- [x] **Step 2:** Fix any finding it lists. Then `grep -rn "cosmicWebDensity/detailRegion" src tests tools packages docs` and fix each hit. Expect `docs/RENDERER.md:54,103,106`; update those paths, prose unchanged.
- [x] **Step 3:** `npm run typecheck:fast` and `npx vitest run tests/conventions tests/layers/cosmicWebDensity tests/services` pass. No new test: the moved suite is the check.
- [x] **Step 4:** Commit: `refactor(volume): detail region moves to core for a second volume Layer`.

---

## P2: coarse + region sampling as a shader lib

### Task 3: Extract `volumeSample.wesl`

review: yes (shaders, TS↔WGSL contract)

**Files:**
- Create: `src/services/gpu/shaders/lib/volumeSample.wesl`
- Modify: `src/services/gpu/shaders/scalarVolume/fragment.wesl` (lines 44-47 `regionSpan`; the LOD and region/base selection at 74-114)
- Test: the existing `tests/services/gpu/renderers/volumeField/volumeFieldRenderer.test.ts` and `tests/services/gpu/shaders/densityLevelTints.parity.test.ts`. No new test.

**Interfaces (Produces):** WGSL functions in `volumeSample.wesl`:

```wgsl
fn regionSpan(origin: vec3<f32>, dir: vec3<f32>, boxLo: vec3<f32>, boxHi: vec3<f32>, tGate: f32) -> vec2<f32>
fn volumeLodOffset(mpcPerT: f32, pxPerRad: f32, baseVoxelMpc: f32) -> f32
/** One field sample at `pos`: region read inside `settled`, base read at `lod` outside, mixed in a fading shell. */
struct VolumeSample { value: f32, level: u32 }
fn sampleVolume(/* textures, samplers, region uniforms, spans, pos, rayDistance, lodOffset, maxLod */) -> VolumeSample
```

- Textures and samplers go in as function parameters; WGSL allows that.
- The `REGION` override cannot live in the lib. The caller passes which spans are live, or keeps the `REGION` branches and calls the lib's read helpers. The implementer picks whichever keeps output bit-identical.
- `scalarVolume/fragment.wesl` keeps its loop, jitter, transfer, palette, envelope and blend.
- Read `.claude/skills/wesl-shaders/SKILL.md` before editing. The lib is imported as `package::lib::volumeSample`, as `volumeRaymarch.wesl` is.

- [x] **Step 1:** Record a before image: `npm run shot -- '<a cosmic-web deep link inside the detail region>' --url <your dev server>`, once with `showLevels` off and once on.
- [x] **Step 2:** Extract. `npx vitest run tests/services/gpu` passes.
- [x] **Step 3:** Shoot the same two links after. The images must be pixel-identical, compared by a byte or pixel diff (for example `cmp` on the PNGs, or ImageMagick `compare -metric AE`). Put both pairs in the PR body.
- [x] **Step 4:** Commit: `refactor(volume): coarse + region sampling into shaders/lib/volumeSample.wesl`.

---

## P3: one generic colour-sample joint on frame steps

### Task 4: `samples` replaces `mask`, tracked per view

review: yes (engine frame order)

**Files:**
- Delete: `src/@types/engine/frame/MaskSampleSource.d.ts`, `src/@types/engine/frame/SampledMask.d.ts`, `src/services/engine/frame/sampledMaskFor.ts`
- Create: `src/services/engine/frame/sampledColourFor.ts`
- Modify: `src/@types/engine/frame/{FrameStep,RenderStepSpec,SlabView}.d.ts`, `src/services/engine/frame/{executeFrame,checkFrameOrder,overlaySceneOcclusion}.ts`, `src/data/rendering/frameSections.ts:376`
- Test: `tests/services/engine/frame/{executeFrame,overlaySceneOcclusion}.test.ts`, the `checkFrameOrder` test file

**Interfaces (Produces):**

```ts
// FrameStep render variant and RenderStepSpec: replaces `mask?: MaskSampleSource`
/** Rows this step's passes read as textures; each must be written earlier in the same view. */
samples?: readonly string[];

// SlabView: replaces `sampledMask?: SampledMask`
/** A declared row's colour view, or null unless an earlier step of THIS view wrote it. */
readonly sampledColour: (row: string) => GPUTextureView | null;

// sampledColourFor.ts
export function sampledColourFor(
  declared: readonly string[],
  renderedInView: ReadonlySet<string>,
  renderTargets: ReadyFrameContext['renderTargets'],
): (row: string) => GPUTextureView | null;
```

- **Per view, not per frame.** `executeFrame` keeps a rendered set per view and resets it when the walk enters a new view. `frameRendered` stays for what reads it today (`renderedTargets`, `executeFrame.ts:190`). Today's mask reads frame-wide `frameRendered` (`sampledMaskFor.ts` header). `dome-occlusion` is written in the same view that samples it; confirm that from `frameSections.ts`, and confirm the dome overlays still get their mask.
- A row not in `declared` returns `null`, so a pass can't read an undeclared row by accident.
- `checkFrameOrder.ts:31,68,170` checks every `samples` entry the way it checks the mask today. Message: `` `checkFrameOrder: step samples '${row}', which no earlier line of its program writes` ``.
- `overlaySceneOcclusion.ts` reads `view.sampledColour('dome-occlusion')` instead of `view.sampledMask?.view`.

- [x] **Step 1:** Write the tests:
  - `checkFrameOrder rejects a samples row no earlier line writes`: the program throws with the message above.
  - `sampledColour returns null for a row written only in an earlier view`: two views; view A writes `x`, view B samples `x` before writing it and gets `null`.
  - `sampledColour returns null for an undeclared row`.
  - Port the existing mask assertions in `executeFrame.test.ts` and `overlaySceneOcclusion.test.ts` to `samples`/`sampledColour`, keeping their intent.
- [x] **Step 2:** `npx vitest run tests/services/engine/frame` fails.
- [x] **Step 3:** Implement. Migrate `frameSections.ts:376` to `samples: ['dome-occlusion']`.
- [x] **Step 4:** `npx vitest run tests/services/engine tests/data` passes. `grep -rn "sampledMask\|MaskSampleSource\|mask: {" src tests` prints nothing.
- [x] **Step 5:** Commit: `refactor(frame): one generic samples joint replaces the dome mask joint`.

---

## P4: a length unit per volume

### Task 5: `VolumeUnit` and the v2 pyramid sidecar

review: yes (binary format)

**Files:**
- Create: `packages/shared/src/@types/data/volume/VolumeUnit.d.ts`, `packages/shared/src/data/volume/volumeUnitToMpc.ts`, `packages/shared/src/data/volume/volumeUnitOrder.ts` (the SCFD byte ids; Task 6 reads it)
- Modify: `src/@types/data/volume/VolumePyramidSidecar.d.ts:8,10`, `tools/@types/volumes/VolumePyramidFieldRow.d.ts`, `tools/volumes/data/volumePyramidFields.ts`, `tools/volumes/buildVolumePyramid.ts`, `tools/volumes/buildVolumeBricks.ts` (if it reads the row's Mpc fields), `src/utils/volume/volumePyramidPlacement.ts`, `src/services/loading/volume/loadVolumePyramid.ts`, `src/services/loading/volume/detailRegion/load/createDetailRegion.ts`, `src/data/volume/volumePyramidDataPrefix.ts`, `tools/deploy/r2/dataFamilies.ts:45,53`, `docs/DATA.md` (pyramid rows)
- Test: `tests/utils/volume/volumePyramidPlacement.test.ts`, `tests/services/loading/volume/loadVolumePyramid.test.ts`, `packages/shared/tests/data/volume/volumeUnitToMpc.test.ts`

**Interfaces (Produces):**

```ts
export type VolumeUnit = 'Mpc' | 'kpc' | 'pc' | 'au' | 'km' | 'm' | 'mm' | 'um';
export const VOLUME_UNIT_TO_MPC: Readonly<Record<VolumeUnit, number>>;
export const VOLUME_UNIT_ORDER: readonly VolumeUnit[];   // index = SCFD byte id; append-only
// VolumePyramidSidecar and VolumePyramidFieldRow: voxelMpc → voxelSize, originMpc → origin, + unit: VolumeUnit
export const VOLUME_PYRAMID_DATA_PREFIX = 'volume-pyramid/v2';
```

- `VOLUME_UNIT_TO_MPC` derives from `PC_TO_MPC` and SI metres (1 pc = 3.0856775814913673e16 m; 1 au = 1.495978707e11 m), never hand-typed exponents.
- `volumePyramidPlacement` is the only place a sidecar becomes Mpc. `createDetailRegion` reads that placement, not the raw sidecar fields.
- The MCPM and 2MRS rows get `unit: 'Mpc'` with their current numbers unchanged.
- Runtime names that hold Mpc after conversion (`baseVoxelMpc`, `DetailRegionDraw.voxelMpc`) keep their names: they're correct.

- [x] **Step 1:** Write the tests:
  - `VOLUME_UNIT_TO_MPC converts each unit`: `pc → 1e-6`, `kpc → 1e-3`, `au → 4.848136811e-12` (to 9 significant digits), `um → 3.240779290e-29`.
  - `volumePyramidPlacement places a pc sidecar where the equivalent Mpc sidecar sits`: same Mpc box, within 1e-15 relative.
  - Port the existing `loadVolumePyramid` and placement fixtures to the v2 sidecar shape.
- [x] **Step 2:** `npx vitest run tests/utils/volume tests/services/loading packages/shared/tests/data/volume` fails.
- [x] **Step 3:** Implement. The builders write `volume-pyramid/v2/`.
- [x] **Step 4:** Tests pass. `grep -rn "volume-pyramid/v1" src tools docs` prints only historical docs under `*/completed/`.
- [x] **Step 5:** Commit: `refactor(volume): pyramid sidecar declares its length unit (volume-pyramid/v2)`.

### Task 6: SCFD v4 with a unit byte; the old dust SCFD path goes

review: yes (binary format)

**Files:**
- Modify: `packages/shared/src/data/volume/scalarFieldFormat.ts` (header table, `VERSION`, encode/decode), the `ScalarFieldCube` type it uses, `src/services/loading/volume/loadScfdVolume.ts`, `src/layers/flow/streamlines/load/flowFieldFetcher.ts`, `tools/flow/buildFlowField.ts`, `tools/flow/verifyFlowField.ts`, `tools/flow-workbench/src/createFlowHarness.ts`, `tools/volumes/buildRhizomeVolume.ts`, `tools/volumes/buildScalarVolumeFixture.ts`, `tools/volumes/renderCubeMips.ts`, `tools/parsers/polyphyTraceSidecar.ts`, `packages/mcpm-workbench/src/export/exportScfd.ts`, `docs/DATA.md` (SCFD row)
- Delete: `tools/volumes/buildDustVolume.ts`, `tests/tools/buildDustVolume.smoke.test.ts`, `tests/data/edenhoferDustAnchors.test.ts`, the `edenhofer-dust-(small|medium|large)` alternative in `tools/deploy/r2/dataFamilies.ts:38`, the `build-dust` npm script (`package.json:63`; the data PR re-adds it for the pyramid)
- Test: `packages/shared/tests/data/volume/scalarFieldFormat.test.ts`, `packages/mcpm-workbench/tests/src/export/exportScfd.test.ts`, `tests/tools/buildRhizomeVolume.smoke.test.ts`

**Byte table (v4; only rows that change):**

| Offset | Bytes | Field | v4 |
|---|---|---|---|
| 4 | 4 | version | `4` |
| 24 | 12 | origin | float32 × 3, **in `unit`** |
| 36 | 4 | voxel_size | float32, **in `unit`** |
| 76 | 1 | unit | uint8, index into `VOLUME_UNIT_ORDER` |
| 77 | 19 | reserved | zero-filled |

- Every current writer writes `unit` = `'Mpc'` with unchanged numbers. Decoders convert through `VOLUME_UNIT_TO_MPC` at the loader, as Task 5 does.

- [x] **Step 1:** Write the tests:
  - `scalarField v4 round-trips unit, origin and voxelSize`, for `'pc'` and `'Mpc'`.
  - `decodeScalarField rejects v3 with the regenerate hint`: the message names the builder, as the v1/v2 rejection does today.
  - `decodeScalarField rejects an unknown unit id`.
- [x] **Step 2:** `npx vitest run packages/shared/tests/data/volume` fails.
- [x] **Step 3:** Implement. Make the deletions.
- [x] **Step 4:** `npm test` passes. `grep -rn "buildDustVolume\|edenhofer-dust-" src tools tests packages` prints nothing.
- [x] **Step 5:** Commit: `refactor(volume): SCFD v4 declares its length unit; drop the unused dust SCFD path`.

### Task 7: Re-bake and hand over the sync (controller, not an implementer)

- [x] Bake the v2 pyramids and v4 SCFDs from the main checkout's `data/raw/`: `build-mcpm`, `build-mcpm-bricks`, `build-2mrs`, `build-2mrs-bricks`, `build-flow-field`, `promote-mcpm-workbench`, plus the polyphorm and CF4 builds that write SCFD. Then `build-data-manifest`. basisu v2.50.0 is required.
- [x] Open the app on the P4 branch with the new files linked. The cosmic web, flow streamlines and polyphorm load and look identical to main; send the shots as dash checks.
- [x] Ask the owner to run `npm run sync-r2-secure` before the app deploys. The old `volume-pyramid/v1/` stays on R2 for open tabs; it's removed later.

Note: the plan's list named CF4/polyphorm SCFD builds that don't exist; the runtime SCFDs are flowfield (re-baked) and mcpm-workbench (never baked, nothing to do).

## Definition of Done

**Deliverables**
- [x] `src/services/loading/volume/detailRegion/` exists with `createDetailRegionHost<Id>`, `createDetailRegionPlanner<Id, K>` and `createDetailRegion`, plus types under `src/@types/loading/volume/detailRegion/`. Nothing of it remains under `src/layers/cosmicWebDensity/detailRegion/`.
- [x] `src/services/gpu/shaders/lib/volumeSample.wesl` exports `regionSpan`, `volumeLodOffset` and `sampleVolume`, and `scalarVolume/fragment.wesl` imports them.
- [x] `FrameStep.samples`, `SlabView.sampledColour` and `sampledColourFor.ts` exist; the `mask` joint types and `sampledMaskFor.ts` are gone.
- [x] The spec and this plan are committed on P1's branch.
- [x] `VolumeUnit`, `VOLUME_UNIT_TO_MPC` and `VOLUME_UNIT_ORDER` exist in `packages/shared`. Pyramid sidecars live under `volume-pyramid/v2/` with `unit`; SCFD writes v4. The dust SCFD path is gone.
- [x] A backlog line: camera-relative placement for volumes below about 1 km.

**Observable behaviours**
- [x] The cosmic web looks identical before and after P2, inside the detail region, with "Colour by level" both off and on. Shot pairs are in P2's PR.
- [x] The cosmic web streams its region at small and large tier after P1: fly into the SDSS volume, see bricks sharpen, toggle the field off and on.
- [x] Dome mode still occludes overlays behind the scene after P3: dome view, labels hidden behind Earth.
- [x] After P4 the cosmic web, flow streamlines and polyphorm 2MRS load from the re-baked files and look identical to main.

**Out of scope**
- [x] Any dust Layer code, the extinction contract, the data bake, the star changes. Those are later plans.
- [x] Moving `clampVolume*`, `deriveVolumeLiveness` or `densityFadeOpacityOf`. They move when the dust Layer becomes their second user, in the feature PR.
