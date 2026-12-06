# Interstellar dust: data, Layer, stars Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development under the lean protocol in `docs/superpowers/conventions/sdd-execution.md`. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Edenhofer 2024 dust map as the `interstellarDust` Layer: extinction of stars and far objects, a glow view, and dereddened star and galaxy catalogs.

**Architecture:** Three stacked PRs.
- **Data** bakes the dust as a `volume-pyramid/v2` field in pc.
- **Layer** adds the extinction march, the fold and the glow.
- **Stars** dereddens the star catalogs and makes the star shaders sample the extinction.

**Tech Stack:** Python (numpy, astropy, healpy), TypeScript, WebGPU, WESL, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-interstellar-dust-layer-design.md`.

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

- [ ] **Step 1:** Add the row, the constant and the scripts. `npm run typecheck` and `npx vitest run tests/tools/volumes` pass.
- [ ] **Step 2:** Commit: `feat(dust): edenhofer-dust pyramid field row and build-dust scripts`.

### Task 3: Bake and hand over the sync (controller)

- [ ] Run the extractor on the full grid, then `build-dust` and `build-dust-bricks` with basisu 2.50.0. Write the manifest union.
- [ ] Record in the PR body:
  - the file sizes per format;
  - the empty-brick fraction;
  - the Ophiuchus check value;
  - the peak.
- [ ] Open the PR on `dust-prep-volume-unit`. Ask the owner to run `npm run sync-r2-secure` before the Layer PR deploys.

---

## Layer PR (`dust-layer`)

Written once the owner rules on ask SXKY: the extinction storage, the band knobs and the galaxy re-bake.

## Stars PR (`dust-stars`)

Written once the owner rules on ask SXKY: the Rust star builder.

## Definition of Done

**Deliverables**
- [ ] `edenhofer_median_d{1,2,4,8}.npy` come from the rewritten extractor. The `edenhofer-dust` pyramid and L0 bricks are under `volume-pyramid/v2/`.

**Out of scope (Data PR)**
- [ ] Any runtime code. The dust renders from the Layer PR on.
