# Rust star builder on the v2 octree: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development, under `docs/superpowers/conventions/sdd-execution.md`. Steps use checkbox (`- [ ]`) syntax.

**Goal:** `tools/stars-rs` writes the shipped `star-catalog/v2` octree, byte-identical to today's bake, then turns on its two extra dedup rules. The TS builder, the TS octree writer and the v1 SKST format are deleted.

**Architecture:** first two prep commits: retire the SKST reader (TS), then the stars-rs I/O seam (flags, wrapper, CI, live famous seed). Then the Rust v2 writer, ported stage by stage from `tools/octree` with JS-exact arithmetic, proven first on a seeded digest and then on full data. Then the app tests move to committed Rust-baked fixtures, the TS writer is deleted, and finally the dedup rules go on with a re-bake.

**Tech stack:** Rust 2021 (stars-rs: rayon, serde_json; this plan adds `sha2`), TS (tsx, vitest), GitHub Actions.

**Spec:** `docs/superpowers/specs/completed/2026-12-25-stars-rs-v2-port-design.md`

## Global constraints

- One PR, with the prep commits first. Each task is its own commit or commits. Commit with explicit `git add <paths>`, never `-A`. No attribution lines.
- Move and rename files with `npm run move-files -- <from> <to>` (`--dry` first), never `git mv` plus hand-edited imports.
- TS owns the reader constants (`src/data/octree/octreeFormat.ts`, `columnIds.ts`, `starOctreeFamily.ts`, the LUT). Rust copies them, and each copy names its TS source in one comment line.
- Byte identity rules for every Rust port task:
  - JS `Math.round(x)` becomes `js_round` (V8's exact form: `ceil`, minus 1 if `ceil − 0.5 > x`); `(x + 0.5).floor()` rounds wrongly at 0.49999999999999994 and 2^52+1.
  - Values that pass through `Float32Array` in TS go through `as f32` in Rust at the same point.
  - JSON number text matches `JSON.stringify` (integral floats print without `.0`), and keys keep the TS order.
  - No fast-math.
  - A diff that traces to a JS quirk not worth copying HALTS: report it, don't copy it.
- Rust holds no default paths. Every input is a flag.
- `npm run build-stars` stays the command name; `build-stars-rs` is deleted.

## Review focus

1. **Header JSON number text.** A float like `0.16` or `12000`, or a large `cellEdge`, prints differently in serde than in JS, so the chunk hash changes. Pinned in Task 5.
2. **Half-way rounding** in quantisation (`u16x3` at exactly `.5`, u8 bins). JS rounds up and Rust's `round` rounds away from zero. Pinned in Task 5.
3. **Write order:** a crash mid-bake must never leave an index naming chunks that were not written. Chunks are written first, the index last. Pinned in Task 7.
4. **The stratify threshold drifting from the app's refine threshold** once the builder stops importing app state. Pinned in Task 10.
5. **A deleted path still referenced** by website facts, `<Repo>` links, docsCommands or the convention-debt lists. The existing suites (`facts.test`, `dataPages.test`, `docsProject.test`, `docAboveDeclaration.test`, `noInlineTypes.test`) fail on it; Task 11 runs them.

---

## Prep

### Task 1: SKST-built tests move to hand-written v2 octrees

**Files:**
- Modify:
  - `tests/layers/starCatalog/resolvedStars/passes/fieldStarSpherePass.test.ts`
  - `tests/layers/starCatalog/resolvedStars/utils/nearestResolvableStar.test.ts`
  - `tests/services/engine/selection/composeSelectionRows.test.ts`
  - `tests/state/selectionRows/watchSelectionRowsSaga.test.ts`
  - `tests/layers/starCatalog/survey/passes/starAggregateUpsamplePass.test.ts`
  - `tests/layers/starCatalog/octreeCut/render/encode/encodeStarCut.test.ts`
  - `tests/services/gpu/shaders/starCutLayout.parity.test.ts`
  - `tests/services/gpu/octree/octreeCutLayout.test.ts`
  - `tests/layers/starCatalog/selection/utils/resolveStarRecord.test.ts`
  - `tests/layers/starCatalog/octreeCut/render/referenceStarCut.test.ts` (only its hand SKST literal at `:52-69`)
  - `tests/layers/starCatalog/survey/load/starCatalogSourceCounts.test.ts` (type parameter only)
  - any `octreeCutGpu` test that builds through `buildStarOctree`
- Create (as needed): `tests/fixtures/<shape>StarOctree.ts`, a hand-written v2 `StarOctree` literal for each shape that more than one test shares.
- Delete: `tests/layers/starCatalog/survey/utils/starOctreeFromSkst.test.ts`

These tests build octrees through `buildStarOctree` → `encodeSkstCatalog` → `starOctreeFromSkst`. Rewrite each as a v2 `StarOctree` literal, following `tests/fixtures/hoistedStarOctree.ts` and `multiRootStarOctree.ts`. Keep what each test asserts:
- `fieldStarSpherePass`: 3 stars in one cell, and record 1 is the unique nearest.
- `nearestResolvableStar`: two 65-star cores in adjacent cells.
- `composeSelectionRows`: `extractRow(1)` equals `resolveStarRecord(…, 1)`, and the focus ids.
- `watchSelectionRowsSaga`: record 0 resolves.

Delete the fat-leaf case of `resolveStarRecord.test.ts` (`:44-99`). It checks a non-monotonic `firstRecord` interleave that only SKST produced. The v2 cases (`:109+`) stay. No new tests.

- [x] Rewrite each file; no import of `starOctreeFromSkst`, `buildStarOctree` or the SKST codec remains in these tests.
- [x] `npx vitest run <each file>` → green.
- [x] Commit: `test(stars): SKST-built fixtures become hand-written v2 octrees`.

### Task 2: retire the SKST v1 reader

**Files:**
- Delete:
  - `src/layers/starCatalog/survey/utils/starOctreeFromSkst.ts`
  - `src/@types/data/starCatalog/SkstCatalog.d.ts`, `SkstNode.d.ts`, `StarCatalogFormat.d.ts`
  - `src/data/starCatalog/starBinCodec.ts`
  - `tools/stars/buildStarOctree.ts`
  - `tests/data/starCatalog/starBinCodec.test.ts`
  - `tests/data/starCatalog/starCatalogFormat.test.ts`
  - `tests/tools/stars/buildStarOctree.test.ts`
- Move: `src/data/starCatalog/starCatalogFormat.ts` → `src/data/starCatalog/starPhotometryLut.ts`
- Modify:
  - `src/@types/data/starCatalog/SurveyStarCatalogSourceEntry.d.ts` (drop `format`)
  - `src/layers/starCatalog/sources/gaia-stars.ts:23`
  - `src/layers/starCatalog/survey/load/starCatalogFetcher.ts:37-51` and its header `:3-7`
  - `src/@types/.../StarCatalogReq.d.ts:8-9` (doc only)
  - `tools/deploy/r2/dataFamilies.ts:26-33` (the `star-catalog-v1` row)
  - SKST mentions in `src/@types/octree/Octree.d.ts`, `OctreeBudgets.d.ts`, `StarColumns.d.ts`, `StarSourceBudgets`, `resolveStarRecord.ts:6`, `octreeCutLayout.ts:46`, `.design-sync/entry/fixtures.ts:306`
  - `tests/data/starCatalog/starCatalogRecord.test.ts` (keep the LUT tests `:49-60`, drop pack/unpack)
  - `tests/layers/starCatalog/survey/load/starCatalogFetcher.test.ts` (drop the SKST case `:139-158` and the `row.format` mock `:14-27`)
  - the tests that use a v1 bin as their example tracked path: `buildDataManifest.test.ts`, `manifestRoundTrip.test.ts`, `dataFamilyOf.test.ts` (switch to another tracked family's file)
  - `tests/helpers/conventions/docAboveDeclarationDebt.ts:131,:942`
  - `src/layers/starCatalog/.../vertex.wesl:139` (mirror comment names the file)
  - `packages/website/src/data/docsScienceFacts.ts:230` (link)

**Behaviour:** the fetcher always reads `octreeIndexPath('star', entry.binBaseName)` and returns `octreeFromIndex(decodeOctreeIndex(buf), starColumnsOf)`. After the move, `starPhotometryLut.ts` holds only `STAR_ABSMAG_*`, `STAR_COLORIDX_*`, `absMagToLutIndex`, `lutIndexToAbsMag`, `bpRpToColorIdx` and `colorIdxToBpRp`. Everything SKST in it is deleted: `:64-89`, `STAR_OFFSET_LEVELS :140`, pack/unpack, encode/decode/empty. No new tests: this task is deletion and plumbing.

- [x] `npm run move-files -- --dry src/data/starCatalog/starCatalogFormat.ts src/data/starCatalog/starPhotometryLut.ts`, then without `--dry`.
- [x] Delete and edit as listed. `grep -rn "skst\|Skst\|SKST\|star-catalog/v1\|STAR_CATALOG_DATA_PREFIX" src tools tests packages` → only `tools/stars-rs` hits remain.
- [x] `npm run typecheck` and `npm test` → green.
- [x] Commit: `refactor(stars): retire the SKST v1 reader; the photometry LUT gets its own file`.

### Task 3: stars-rs takes every path as a flag; a TS wrapper fills them; CI runs its tests

**Files:**
- Modify: `tools/stars-rs/src/main.rs:62-97, :148, :232-296`, `package.json:65-66`, `.github/workflows/ci.yml` (job beside `cloud-bake-rs`, `:234-252`), `packages/website/src/data/docsCommands.ts:87-89`
- Create: `tools/stars/bakeStars.ts`

**CLI contract (Rust).** Every flag is required except `--pages`. An unknown or missing flag exits 2 with a message on stderr.

```
stars-rs bake
  --gaia-pages <dir>             # gaia_page_*.csv
  --gcns <file>  --hip <file>  --hip-xmatch <file>
  --famous-seed <file>
  --constellation-lines <file>  --constellation-overrides <file>
  --out <dir>                    # also where dust bricks are read (manifest.json)
  [--pages <n>]
```

stdout is exactly one JSON line, `{"stars":N,"chunks":N,"indexBytes":N,"files":[...]}`, with paths relative to `--out`. Logs go to stderr. `--compare` and the crate-anchored defaults (`main.rs:63-72`) are deleted.

**Wrapper.** `tools/stars/bakeStars.ts`, following `tools/clouds/bakeClouds.ts:16-56`:
- maps `rawDataPath` keys to flags: `gaia.dir`, `gaia.gcns`, `gaia.hipparcos`, `gaia.hip-xmatch`, `famous-stars.seed`, `constellations.lines`, `constellation-overrides.seed`;
- takes `--out` (default `public/data`) and an optional `--pages`;
- exits 2 if any input is missing;
- spawns `cargo run --release --manifest-path tools/stars-rs/Cargo.toml -- bake …` and forwards the exit status.

`build-stars` becomes `tsx tools/stars/bakeStars.ts && npm run build-data-manifest`. Delete `build-stars-rs` from `package.json` and `docsCommands.ts`.

**CI.** A job `stars-rs`, identical in shape to `cloud-bake-rs`: `workspaces: tools/stars-rs`, `cargo test --release --manifest-path tools/stars-rs/Cargo.toml`.

No new test: the wrapper is plumbing (same as `bakeClouds.ts`). The existing Rust tests must keep passing.

- [x] Implement, then run `cargo test --release --manifest-path tools/stars-rs/Cargo.toml` → green.
- [x] `npm run build-stars -- --pages 1 --out <scratch>` → exit 0 and the one-line JSON. Output is still v1 here.
- [x] `npx vitest run tests/packages/website/docsProject.test.ts` → green.
- [x] Commit: `build(stars-rs): every path from the registry through a launcher; CI runs its tests`.

### Task 4: stars-rs reads the famous-star seed at bake time

**Files:**
- Modify: `tools/stars-rs/src/population.rs:88-92, :174`, `tools/stars-rs/src/main.rs`, `tools/famous/buildFamousStars.ts` (delete `seedToRustConst` and its writer `:185`, and the stale header line `:9`), `tests/tools/famous/buildFamousStars.test.ts:174`, `tools/stars-rs/Cargo.toml` (comment `:22-24`)
- Delete: `tools/stars-rs/src/famous_ids.generated.rs`

**Behaviour:**
- `population` takes `famous_gaia: &FxHashSet<u64>` and `famous_hip: &FxHashSet<u32>` built from the seed. Reuse `constellations.rs:146` `load_famous_seed`.
- The set must equal the old `FAMOUS_STAR_GAIA_IDS` / `FAMOUS_STAR_HIP_IDS`, which came from all `STAR_SEEDS` (famous stars and the Sun). TS selects through `selectDedupEntries` (`tools/parsers/famousStarsSeed.ts:327`): non-null `gaiaDr3`. Mirror that rule.

**Check, once, not committed:** before deleting the generated file, a throwaway test asserts that the seed loader yields exactly its two arrays. Record the result in the ledger and don't commit the test: a committed snapshot would break every time a famous star is added.

- [x] Run the one-off check → equal sets. Implement, then `cargo test` → green.
- [x] Delete the generated file and the TS writer. `npx vitest run tests/tools/famous` → green.
- [x] Commit: `refactor(stars-rs): famous ids come from the seed at bake time`.

---

## Feature

### Task 5: Rust v2 encoding primitives — `review: yes`

**Files:**
- Create in `tools/stars-rs/src/`: `octree_format.rs`, `js_json.rs`, `encode_object.rs`, `content_hash.rs`
- Modify: `Cargo.toml` (add `sha2`)

**Contract:**
- `octree_format.rs` copies `src/data/octree/octreeFormat.ts:3-54`, `columnIds.ts:5` and the `STAR_COLUMN_SCHEMA` q0/q1 (`starOctreeFamily.ts:13`, computed in f64 exactly as TS does).
- `js_json.rs` has `fn js_number(x: f64) -> String`, which returns the `JSON.stringify` text.
- `encode_object.rs` has `fn encode_octree_object(magic: &[u8;4], header_json: &str, nodes: &[NodeRow], columns: &[(ColumnStore, &[u8])]) -> Vec<u8>`. It ports `tools/octree/encodeOctreeObject.ts:32`: magic, version u16 at 4, headerBytes u32 at 6, JSON at 10 padded with 0x20 to a multiple of 8, the node table, then each column aligned to 8.
- `content_hash.rs` has `fn content_hash8(bytes: &[u8]) -> String`: the first 8 hex characters of SHA-256.

Node row, 24 bytes, little-endian (source `octreeFormat.ts:11-20`):

| byte | field | type |
|---|---|---|
| 0 | morton | u32 |
| 4 | level | u8 |
| 5 | childMask | u8 |
| 6–7 | reserved | 0 |
| 8 | firstRecord | u32 |
| 12 | own | u32 |
| 16 | blob | u32 |
| 20 | chunkRef | u32 (`0xffffffff` = none) |

**Tests (Rust):**
- `js_number_matches_json_stringify`: `0.16→"0.16"`, `10.0→"10"`, `12000.0→"12000"`, `1e21→"1e+21"`, `1e-7→"1e-7"`, `0.000001→"0.000001"`, `-0.0→"0"`, and a 17-digit cellEdge value taken from today's index header.
- `round_half_matches_js`: `0.5→1`, `-0.5→0`, `2.5→3`.
- `encoded_object_matches_ts_bytes`: encode one tiny chunk and byte-compare with a golden. Produce the golden once by running the TS `encodeOctreeObject` from a scratch script. Commit the golden under `tools/stars-rs/tests/golden/`.

- [x] Write the tests, implement, then `cargo test` → green.
- [x] Commit.

### Task 6: Rust stratify + aggregate — `review: yes`

**Files:** Create `tools/stars-rs/src/stratify.rs`, `aggregate.rs`.

**Contract:** port `tools/octree/stratifyOctree.ts:30-183`, `levelForMagnitude.ts:9`, `aggregateRules.ts:8`, `columnAggregate.ts:6` and `tools/stars/mergeFluxAggregate.ts:94,104`, with the same arithmetic order (`aggregateRules.ts:7` says the order is load-bearing).
- `fn stratify(positions: &[f64], abs_mag: &[f32], colour: &[f32], grid: &Grid, s: &Stratify) -> StratifiedTree`
- `Stratify { thr: f64, m_lim: f64, ref_unit: f64 }`, with the production value `GAIA_STRATIFY = { thr: 0.16, m_lim: 10.0, ref_unit: 10.0 }`.
- Key = `level·2^32 + (morton >> 3·level)`. Ties break by population index.
- Sums are f64. Output columns are f32.

**Tests (Rust):** port the assertions of `tests/tools/octree/stratifyOctree.test.ts` and `levelForMagnitude.test.ts` that check behaviour (node rows, owners, blob counts, level clamp). Skip ones that only restate types.

- [x] Write the tests, implement, then `cargo test` → green.
- [x] Commit.

### Task 7: Rust chunk + quantise + write, the pure `build` core, the seeded digest — `review: yes`

**Files:**
- Create in `tools/stars-rs/src/`: `chunk.rs`, `write_catalog.rs`, `build.rs`, `seeded_input.rs` (`#[cfg(test)]` or shared with `fixtures`)
- Modify: `main.rs`, `population.rs` (the dedup gate, and the f32 LUT snap; add `color_idx_to_bp_rp`)

**Contract:**
- `chunk.rs` ports `tools/octree/chunkOctree.ts:24-213` exactly: the multi-pass root finding, root packing in leaf-key Morton order, breadth-first ids, the `firstRecord` renumbering, and the same STOP messages for `MAX_OWN_COUNT` 8192 and for level-0 rows in the index.
- `write_catalog.rs` ports `tools/octree/writeOctreeCatalog.ts:31-107`:
  - `u16x3 = clamp(js_round(f·65536), 0, 65535)`; `u8 = clamp(js_round((v−q0)/q1), 0, 255)`.
  - JSON key order: chunk header `{kind, level, morton, nodes, records, chunks}`; ref `{id, level, morton, roots, hash, bytes, nodes, records, recordBase}`; index header per `:71-83` with `stats: {starCount, chunkCount}`.
- `build.rs`:
  - `pub struct BuildParams { pub chunk_capacity: usize, pub chunk_node_cap: usize, pub stratify: Stratify }`
  - `pub const PRODUCTION: BuildParams = BuildParams { chunk_capacity: 32_768, chunk_node_cap: 2_048, stratify: GAIA_STRATIFY }`
  - `pub fn build(pop: &SnappedPopulation, grid: &Grid, p: &BuildParams) -> Vec<(String, Vec<u8>)>` returns paths relative to `--out` (`star-catalog/v2/stars/<level>-<morton>.<hash8>.bin`, then `star-catalog/v2/stars.bin` last).
- `main` writes the files in the returned order. The v1 write path is no longer called (its code is deleted in Task 11).
- LUT snap per `tools/stars/buildStars.ts:332-339`: `abs_mag = lut_index_to_abs_mag(abs_mag_to_lut_index(m)) as f32`, and the colour likewise.
- Dedup gate: `const EXTRA_DEDUP: bool = false;` in `population.rs` wraps `famous_gaia_subtraction`'s HIP union, the direct famous-HIP drop (`:443`) and `positional_gap_subtraction`. With the gate off, selection equals TS `selectStars.ts:99`.

**Tests (Rust):**
- `seeded_bake_matches_ts_digest`: `seeded_input.rs` ports `randomOctreeRecords` (`tests/fixtures/makeOctreeBuildInput.ts:31`, mulberry32 from `packages/shared/src/utils/random/mulberry32.ts`) and reproduces the input of `buildOctreeCatalog.test.ts:133` (`nestedObjects(3)`, `meta()`). Building it and taking `content_hash8` of `stars.bin` gives `"2a8af3b2"`.
- `index_is_the_last_file`: the last entry of `build`'s output is `star-catalog/v2/stars.bin`.
- Port the behavioural assertions of `tests/tools/octree/chunkOctree.test.ts` (row and record bounds, nesting, parent written after children).

- [x] Write the tests, implement, then `cargo test` → green, digest included. A digest miss that traces to a JS quirk HALTS (see Global constraints).
- [x] Commit: `feat(stars-rs): write the v2 octree (extra dedup gated off)`.

### Task 8: committed Rust-baked fixtures and their golden test

**Files:**
- Modify: `tools/stars-rs/src/main.rs` (a `fixtures` subcommand)
- Create: `tools/stars-rs/src/fixtures.rs`, `tests/fixtures/star-octree/**`

**Contract:** `stars-rs fixtures --out <dir>` writes these sets from seeded inputs (`seeded_input.rs`). Each set is a folder holding `star-catalog/v2/stars.bin` and `star-catalog/v2/stars/*.bin`.

| set | input | params | serves |
|---|---|---|---|
| `tiny` | 3 hand-placed stars, all columns | PRODUCTION | readOctreeFileHeader |
| `chunked` | seeded 2000 stars | small capacities, picked so there are ≥3 index-rooted chunks and a chain index→c→c→c | octreeChunkStream, fetchPrebuiltData, collectOctreeChunks, starCatalogFetcher (≥2 refs), octreeFormat (decode) |
| `ref200`, `ref2000` | seeds 7 / 11, grid bits 6, cellEdge 10, unchunked | huge capacities | referenceStarCut |

The `stratify` in every fixture header is `GAIA_STRATIFY`.

**Test (Rust):** `fixtures_match_committed_files`. It builds every set in memory and byte-compares each file with `../../tests/fixtures/star-octree/`, including the file-name set. With `UPDATE_GOLDEN=1` it rewrites the folder instead and passes.

- [x] Implement, then `UPDATE_GOLDEN=1 cargo test fixtures`, then `cargo test` → green.
- [x] `du -sh tests/fixtures/star-octree` → under ~200 KB (report the number).
- [x] Commit: `test(stars-rs): committed v2 fixtures, kept fresh by cargo test`.

### Task 9: full-data proof (controller-run, no code)

The controller runs this, not an implementer. Nothing is committed: the result goes in the ledger and the PR body.

- [x] Leaf-symlink the raw Gaia inputs from the main checkout if they are missing in the worktree (as in the dust bake).
- [x] Make a scratch out dir. Copy (not symlink) the main checkout's `public/data/manifest.json` and the dust brick files it names into it, because the worktree `public/data` is a symlink to main and must not be written.
- [x] `npm run build-stars -- --out <scratch>` without `build-data-manifest`: run the wrapper directly, `tsx tools/stars/bakeStars.ts --out <scratch>`.
- [x] Check `content_hash8(<scratch>/star-catalog/v2/stars.bin) == "ae004fc2"`.
- [x] Check that the set of chunk file names equals the 882 names in the R2 bake. List them from the main checkout's `public/data/star-catalog/v2/stars/`, or walk them with `collectOctreeChunks`.
- [x] Record the timings (wall and peak RSS) and the result. A mismatch HALTS for diagnosis, star by star, before Task 10.

### Task 10: app tests read the committed fixtures

**Files:**
- Modify:
  - `tests/services/octree/octreeChunkStream.test.ts`
  - `tests/tools/fetch/fetchPrebuiltData.test.ts`
  - `tests/tools/deploy/r2/collectOctreeChunks.test.ts`
  - `tests/layers/starCatalog/survey/load/starCatalogFetcher.test.ts`
  - `tests/tools/utils/io/readOctreeFileHeader.test.ts`
  - `tests/data/octree/octreeFormat.test.ts`
  - `tests/layers/starCatalog/octreeCut/render/referenceStarCut.test.ts`
- Move: `tools/octree/encodeOctreeObject.ts` → `tests/helpers/octree/encodeOctreeObject.ts`, and `tools/@types/octree/OctreeRawColumn.ts` → `tests/helpers/octree/@types/OctreeRawColumn.ts` (test-only from here on)
- Create: `tests/helpers/octree/starOctreeFixturePath.ts` (one function: `starOctreeFixturePath(set: 'tiny' | 'chunked' | 'ref200' | 'ref2000'): string`)

**Behaviour:**
- `octreeChunkStream` reads its refs, ids and record bases from the `chunked` fixture headers instead of hard-coding them. Keep its three topology assertions: deepest-first eviction, a parent outliving its child in the LRU, and the record-base lookup.
- `collectOctreeChunks` copies `chunked` into a temp dir before mutating it.
- `octreeFormat.test` decodes `chunked` for round-trip, alignment and magic/version (byte patches on a copy). The 7-store and missing-column cases keep the moved test-side encoder.
- `referenceStarCut` decodes `ref200` / `ref2000` and keeps its assertions at `:325`, `:363` and `:372-373`.

**New test:** `the star fixture's stratify threshold is the app's refine threshold` (in `tests/data/octree/`). It reads the `chunked` index header and asserts `header.stratify.thr === initialState.refineThreshold` (`src/layers/starCatalog/state/starCatalogs/initialState.ts:11`).

- [x] `npm run move-files -- --dry …` for both moves, then for real.
- [x] Rewrite the tests. None of them imports `tools/octree` or `tools/stars` any more.
- [x] `npx vitest run` on the 7 files and the new test → green.
- [x] Commit: `test(octree): app tests read Rust-baked fixtures`.

### Task 11: delete the TS builder, the TS octree writer and the Rust v1 path

**Files:**
- Delete:
  - `tools/stars/` except `bakeStars.ts`: `buildStars.ts`, `dereddenGaia.ts`, `dereddenHipparcos.ts`, `mergeFluxAggregate.ts`, `resolveStarDistancePc.ts`, `selectStars.ts`, `supplementTaper.ts`, `data/`
  - `tools/octree/`, the rest of `tools/@types/octree/`, `tests/fixtures/makeOctreeBuildInput.ts`
  - `tests/tools/stars/`, `tests/tools/octree/`
  - in Rust: `tiers.rs`, `compare.rs`, `octree.rs`, the SKST half of `format.rs` (keep the LUT functions), `quantize_population`, and the `flate2` dependency
- Modify:
  - `tests/tools/volumes/dust/dustColumnTau.rustFixture.test.ts:8-9` and `tests/fixtures/dust-column/expected.json`: drop the coefficient half. `dust.rs` tests pin `GAIA_EXTINCTION_PER_AV` / `HIPPARCOS_EXTINCTION_PER_AV` directly, with values copied from `tools/stars/data/*` before deleting.
  - `tests/helpers/conventions/docAboveDeclarationDebt.ts:1838-1840`, `inlineTypeFiles.ts:227-231`
  - `tools/parsers/famousStarsSeed.ts:7,314`, `data/raw/gaia/README.md:58` (cite stars-rs)
  - docs: `docs/DATA.md:28,44,188-193,307`, `docs/RENDERER.md:50`, `README.md:117`, `ATTRIBUTIONS.md:403,430`, `docs/science.md:18`, `.claude/skills/add-data-source/SKILL.md:119`
  - `tools/stars-rs/README.md`: drop the "TS is the spec" framing, and restate the parity contract as "TS owns reader constants; committed fixtures prove them"
  - the `.rs` header comments that call the TS builder the spec
  - website: `docsDataFacts.ts:33`, `docsScienceFacts.ts:67`, `scienceFacts.ts:93` (point at the Rust sources), `content/docs/data/pipeline.mdx:113` (and its "Rust writes the older single-file form only" sentence)
  - `src/layers/constellations/figures/load/constellationsFetcher.ts:26` (regenerate hint → `npm run build-stars`)

No new tests.

- [x] Delete and edit. `grep -rn "tools/stars/\(build\|deredden\|select\|merge\|resolve\|supplement\)\|tools/octree\|build-stars-rs" --exclude-dir=node_modules .` → only `docs/superpowers/**/completed/` hits.
- [x] `cargo test` and `npm run typecheck` and `npm test` → green.
- [x] Commit: `refactor(stars): stars-rs is the only star builder; the TS builder and v1 path are deleted`.

### Task 12: extra dedup on, re-bake, sync

**Files:** Modify `tools/stars-rs/src/population.rs` (delete `EXTRA_DEDUP` and its branches), `tools/stars-rs/README.md` and `docs/DATA.md:193` (the dedup rules are now the only behaviour).

- [x] Delete the gate. `cargo test` → green; the fixtures don't change, because their inputs have no famous or HIP rows. If they do change, regenerate them and say why.
- [x] Controller: re-bake into a scratch dir as in Task 9. Record the per-rule counts (`famousSubtracted` by Gaia and by HIP, `positionalGapSubtracted`) and the deltas in stars, index records and chunks against Task 9. Put them in the commit body.
- [x] Commit: `feat(stars-rs): famous-by-HIP and positional-gap dedup on`.
- [x] Controller: from the worktree, `tsx tools/stars/bakeStars.ts --out <main checkout>/public/data`, then `npm run build-data-manifest` in the main checkout. Then do a visual check: before/after shots at the Hyades and Orion, as a dash check. The owner keeps the verdict.
- [x] On a pass: `npm run sync-r2-secure` from the main checkout (it uploads chunks before the index). Verify one chunk and the index with curl. List any `star-catalog/v1/` objects still on R2 for the owner to delete.

## Rust conventions (owner ruling 2026-12-26, ask uVgG)

Both crates, `tools/stars-rs` and `tools/cloud-bake-rs`, follow one set of file-shape rules, enforced by a ratchet test. Each task is its own commit or commits. Every move keeps behaviour: no logic edits ride a move.

The rules (exact values):

- **R1:** at most **250 code lines** per `.rs` file, outside its `#[cfg(test)]` module. A code line is non-blank and not a `//` comment.
- **R2:** an inline `#[cfg(test)] mod tests { … }` holds at most **150** non-blank lines. A bigger one moves to `<module>/tests.rs`, declared as `#[cfg(test)] mod tests;`. The test module comes last in its file.
- **R3:** the comment budget from `docs/superpowers/conventions/comments.md`: the module header is at most **10** lines, and comment lines (`//`, `///`, `//!`) are at most half the code lines.
- **R4:** a folder holds at most **8** `.rs` files, `tests.rs` not counted. Stages get folders (`<stage>.rs` beside `<stage>/`; no `mod.rs`).
- **R5:** `main.rs` is CLI wiring only: `mod`, `use` and `fn main`. Flag parsing lives in `cli.rs`.

### Task 13: `cargo fmt` and `clippy -D warnings` clean, enforced in CI

- [x] `cargo fmt` over both crates, as its own commit (formatting only).
- [x] Fix every `cargo clippy --release --all-targets -- -D warnings` finding in both crates. The V8/fdlibm constants in `js_math.rs` are byte-identity load-bearing: allow `clippy::excessive_precision` and `clippy::approx_constant` on them, never rewrite them.
- [x] Both CI jobs gain `cargo fmt --check` and `cargo clippy --release --all-targets -- -D warnings` before `cargo test` (toolchain `components: rustfmt, clippy`).
- [x] stars-rs `cargo test --release` passes, the fixtures golden test included. cloud-bake-rs `cargo test --release` passes.

### Task 14: the Rust conventions rule and its ratchet test

- [x] `.claude/rules/rust-file-shape.md` (`paths: tools/*-rs/**/*.rs`) states R1–R5, each with its why in one line.
- [x] `tests/conventions/rustFileShape.test.ts` checks R1–R5 over every `tools/*-rs/src/**/*.rs`, in the ratchet idiom of `componentFolder.test.ts`: per rule, an `allowed` debt list in `tests/helpers/conventions/rustFileShapeDebt.ts`. A listed file must still break its rule, or the test fails and asks for the row's removal.
- [x] The debt list starts with today's offenders; Task 15 removes every stars-rs row.

### Task 15: stars-rs in stage folders

- [x] Stage folders: `input/` (parse, population, dust, seeded_input, taper), `octree/` (stratify, aggregate, chunk, write_catalog, octree_format, encode_object, content_hash, morton, build), `js/` (js_math, js_json), `constellations/`. Where a file belongs is the implementer's call when this list leaves it open.
- [x] Split `constellations.rs`, `population.rs` and `chunk.rs` along their concerns until R1 holds; tests over 150 lines move to `<module>/tests.rs`.
- [x] `main.rs` keeps only CLI wiring (R5).
- [x] stars-rs `cargo test --release`, fmt and clippy pass; the fixtures golden test and a full bake equal to the R2-synced one prove the bytes (the seeded digest test was deleted with the TS-parity tests in `77608535f`). Every stars-rs row leaves the debt list.

cloud-bake-rs's restructure moved to its own PR (owner ruling 2026-12-26): its rows stay on the debt list, and the work is backlogged (`docs/backlog/2026-12-26-cloud-bake-rs-file-shape.md`).

## Definition of Done

- [x] **Deliverables:**
  - `tools/stars/bakeStars.ts`;
  - the stars-rs `bake` subcommand (the `fixtures` subcommand was dropped at the deletion audit, owner ruling: `UPDATE_GOLDEN=1 cargo test` writes the same fixtures);
  - `tests/fixtures/star-octree/{tiny,chunked,ref200,ref2000}`;
  - the CI job `stars-rs`;
  - `src/data/starCatalog/starPhotometryLut.ts`.
- [x] **Gone:**
  - `tools/octree/` and every file of `tools/stars/` except `bakeStars.ts`;
  - `famous_ids.generated.rs`, `StarCatalogFormat`, `starOctreeFromSkst`, `starBinCodec`;
  - the `star-catalog-v1` data family and the `build-stars-rs` script.
- [x] **Proof recorded in the PR body:** Task 9's index hash `ae004fc2` and the 882 identical chunk names; Task 12's per-rule stats.
- [x] **Smoke** (2026-12-26, on the R2-equal bake):
  - the default no-hash boot draws stars;
  - `#focus=star-betelgeuse` focuses and picks;
  - the Hyades and Orion before/after pair passed the controller's check (the owner delegated it, ruling 4 of ask GdFA);
  - the sky around η Carinae (2.3 kpc) streams chunks; the only console error is an SDSS thumbnail 404 outside the SDSS footprint.
- [x] **Out of scope:** a generic Rust octree writer for other families; reader store pruning (the owner ruled to keep all 7); `tests/fixtures/scalar-volume/tiny-8x8x8.scfd` (backlog).
