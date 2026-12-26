# Rust star builder on the v2 octree: design

**Date:** 2026-12-25 · **Branch:** `worktree-stars-rs-v2-port` · **Replaces backlog:** "Port stars-rs to the v2 octree", "Rust tools: registry paths + CI for stars-rs", "Delete the v1 SKST star path"

## Intent

`tools/stars-rs` becomes the only star builder. It writes the shipped `star-catalog/v2` octree (index + chunks). The TypeScript builder (`tools/stars`, `tools/octree`) and the v1 SKST format, which nothing reads, are deleted. Why: two builders means two pipelines to keep in parity. The TS bake needs a 16 GB heap and takes 22 minutes.

## Owner rulings (2026-12-25)

- Rust is the only star builder. The same PR deletes `tools/stars/`, `tools/octree/`, the v1 SKST output and the app's SKST reader.
- **Proof:** the first Rust bake is byte-identical to today's R2 bake: index `stars.ae004fc2.bin`, the same 882 chunk names.
- Rust's two extra dedup rules go **on in this PR**, in their own commit after the proof, with a per-rule stats diff, then a re-bake and R2 sync.
- **App-test fixtures:** small Rust-baked bins, committed, checked fresh by a cargo test.
- **Format constants:** TS owns the reader constants and Rust copies them. TS tests that decode the committed Rust bins are the parity check.
- **Reader column stores:** all 7 stay (`f32 f16 u8 u16 u32 i8 u16x3`). Their round-trip test keeps a test-side encoder.
- **Packaging:** one PR, prep commits first.

## Goals / non-goals

- **Goals:**
  - one builder;
  - every raw path comes from `rawDataRegistry` through a TS wrapper;
  - stars-rs `cargo test` runs in CI;
  - the app tests don't depend on a TS writer;
  - the v2 bytes are unchanged until the dedup commit.
- **Non-goals:**
  - a generic Rust octree writer for other families (GLADE #932 ports if it is revived);
  - changing the v2 format;
  - runtime changes.
- **Anti-goal:** copying a JS bug into Rust to get byte identity. A diff that traces to a JS quirk not worth copying **halts** for the owner's ruling (time-box: one investigation per diff class).

## Approaches considered

1. **Rust owns the constants and generates the TS file** (`emit-ts`, then a committed `octreeFormat.generated.ts` with a freshness test). One home, but it adds a generator, a generated file and a check. Rejected by the owner.
2. **TS owns the constants, Rust copies them, and the committed fixtures are the parity check.** Chosen: the fixtures exist anyway, and any drift fails the TS decode tests.
3. **Keep a TS octree writer for tests.** Rejected for star objects, because it would be a second writer. Kept only as a test-side encoder for the container tests of the 7 stores, per the owner's ruling on stores.

## Ground preparation

Refactor-ground checkpoint signed off 2026-12-25 (page: 6 contracts, 2 prep commits, 4 feature commits). Recon notes: `.claude/desk/stars-rs-v2-stage-map.md` (desk, not committed).

**Prep commits, first and standalone:**

- **P1: retire the SKST v1 reader (TS only).** `format` is not a real discriminant: there is one read (`starCatalogFetcher.ts:37`), and the only row, `gaia-stars.ts:23`, sets `'octree'`. Delete:
  - `SurveyStarCatalogSourceEntry.format`, `StarCatalogFormat`, the fetcher's v1 branch;
  - `starOctreeFromSkst`, `SkstCatalog` and `SkstNode`;
  - the SKST half of `starCatalogFormat.ts`, and `starBinCodec.ts`;
  - the deploy row `star-catalog-v1` (`dataFamilies.ts:26`);
  - the TS SKST builder `tools/stars/buildStarOctree.ts`.

  The frozen photometry LUT, the surviving half of `starCatalogFormat.ts`, moves with `move-files` to a name that says what it is (`src/data/starCatalog/starPhotometryLut.ts`). Tests built on SKST move to hand-written v2 literals (precedent `tests/fixtures/hoistedStarOctree.ts`). The two tests that check SKST-only shapes are deleted: `starOctreeFromSkst.test`, and the fat-leaf case in `resolveStarRecord.test`. Tests that use a v1 bin as an example path take another tracked file. Also on the list from that backlog item: `octreeCutGpu` and `starCatalogSourceCounts` (type only), plus the SKST mentions in `StarOctree`, `StarColumns`, `StarSourceBudgets`, `StarCatalogReq`, `resolveStarRecord` and `octreeCutLayout`.
- **P2: the stars-rs I/O seam.**
  - Every input is a required flag: Gaia pages dir, GCNS, HIP2, xmatch, famous seed, constellation lines, constellation overrides, `--out`. Rust holds no defaults and joins no file names.
  - It prints a one-line JSON summary on stdout.
  - The TS wrapper `tools/stars/bakeStars.ts` resolves the registry keys and spawns cargo (pattern: `tools/clouds/bakeClouds.ts`).
  - `npm run build-stars` points at the wrapper; `build-stars-rs` is deleted. The name `build-stars` stays, so the regenerate hints stay true.
  - Rust reads the famous-star seed at bake time with the reader constellations already uses, so `famous_ids.generated.rs` and `seedToRustConst` go.
  - A CI job, `stars-rs`, runs beside `cloud-bake-rs`.
  - Output is still v1 at this point.

**Growth (plain additions):** Rust modules for stratify, aggregate, chunk, quantise, and encode with JS-exact JSON and SHA-256 · a `fixtures` subcommand · committed fixture bins.

**Adjacent, backlog by default:** `tests/fixtures/scalar-volume/tiny-8x8x8.scfd` is read by nothing.

## Design

### Pipeline (Rust, after the port)

`parse → population (distance, taper, deredden, dedup, cap) → grid → LUT snap (f32) → stratify → aggregate → chunk → quantise → encode → write`

Everything up to the grid already exists in stars-rs. The rest ports from `tools/octree/*` and `tools/stars/buildStars.ts:300-360`, with the same arithmetic order. The core is pure: `build(inputs) -> Vec<(path, bytes)>`. Only `main` touches the filesystem. Chunk files are written first and the index last. The constellations stage stays as it is (it needs `Population.ids` and `Star.app_mag`).

The v1 code goes: `tiers.rs`, `compare.rs`, `octree.rs`, the SKST half of `format.rs`, `quantize_population`, gzip.

### Byte-identity traps (each one a test or a note in code)

- The snapped absMag and colour round to f32 before level, flux and columns. The output columns are f32 before quantisation.
- JS `Math.round` rounds half toward +∞. Rust uses V8's exact form (`js_round`), not `(x + 0.5).floor()`, whose sum itself rounds at 0.49999999999999994 and 2^52+1.
- Header JSON is hashed into the file names, so Rust writes `JSON.stringify` number text (`10`, not `10.0`; JS exponent thresholds) and keeps the TS key order.
- V8 and libm differ on `pow`, `log10`, `log2`, `sin` and `cos`. Own-record flux and level take only 128 snapped inputs each, so a table is an option.
- Population order is Gaia, then GCNS-only, then Hipparcos (the stratify tie-break).
- No fast-math or FMA.

### Format constants

TS keeps `src/data/octree/octreeFormat.ts`, `columnIds.ts`, `starOctreeFamily.ts` and the LUT. Rust's copy names its TS source in a header comment.

The builder-only constants live in Rust alone: chunk capacity 32 768, node cap 2 048, aggregate rules, stratify `{thr 0.16, mLim 10, refUnit 10}`. The index header carries `stratify`, so one TS test asserts that the fixture header's `thr` equals the app's `initialState.refineThreshold`. That replaces today's import of app state into the builder.

### Fixtures

- `stars-rs fixtures --out tests/fixtures/star-octree/` bakes from small in-Rust inputs. The plan sizes the sets from the test needs (stage-map table):
  - an unchunked tiny set;
  - a chunked set with at least 3 index-rooted chunks and a nested chain of depth 3;
  - the node tables `referenceStarCut` needs.
- `cargo test` re-bakes them in memory and byte-compares with the committed files. `UPDATE_GOLDEN=1` rewrites them. The `stars-rs` CI job runs it.
- **Cross-check while TS still exists:** Rust ports the seeded input generator (`makeOctreeBuildInput` + mulberry32) and reproduces the TS digest `2a8af3b2` (`buildOctreeCatalog.test.ts:133`).
- Byte-level tests read these bins:
  - `octreeChunkStream`, `fetchPrebuiltData`, `collectOctreeChunks` (copied to a temp dir), `starCatalogFetcher`, `readOctreeFileHeader`.
  - `octreeFormat.test` decodes a real index and chunk. Its 7-store and missing-column cases use the test-side encoder: `tools/octree/encodeOctreeObject.ts` moves to `tests/helpers/octree/`, test-only.
- The dust coefficients stop being imported from `tools/stars/data/`. `dust.rs` tests pin them, and `expected.json` keeps the column τ.

### Dedup rules

The two extra rules (`famous_gaia_subtraction` over Gaia ∪ HIP, and `positional_gap_subtraction`) are gated off for the proof. In the dedup commit they go on and the gate is deleted. The commit body carries the per-rule counts and the star, index-record and chunk deltas.

## Commit sequence (one PR)

1. **P1** retire the SKST reader · 2. **P2** I/O seam + CI + live famous seed
3. **F1** Rust v2 writer + fixtures + goldens, dedup gated off; digest `2a8af3b2` reproduced
4. **F2** full-data proof, no code: Rust bake vs R2. The index hash `ae004fc2` must match and the chunk-name set must equal today's 882; the manifest diff goes in the PR.
5. **F3** TS tests on the fixtures; delete `tools/stars` (except the wrapper), `tools/octree`, `tools/@types/octree`, `tests/fixtures/makeOctreeBuildInput.ts`, `tests/tools/{stars,octree}`, the convention-debt entries; update docs and website refs (`DATA.md`, `ATTRIBUTIONS.md`, `tools/stars-rs/README.md` parity restated, `pipeline.mdx`, `docsCommands`, the facts files)
6. **F4** dedup on · re-bake · R2 sync (`sync-r2-secure`; chunks first, index last). The v1 tier bins on R2 (`star-catalog/v1/`) leave the manifest in P1; if the sync does not prune them, deleting them is a listed step the owner runs.

## Risks

- **Byte identity costs more than porting:** the f32, JSON and transcendental traps. Mitigation: digest-level cross-check on fixtures first, and the time-boxed halt rule above.
- **A deleted path still named somewhere:** website `facts.test`, `dataPages.test` and `docsProject.test` fail on such paths, and the convention-debt lists fail on missing files. The suite catches it.
- **F4 changes what users see:** fewer duplicate bright stars. The visual check goes to the owner with a before/after pair at the Hyades and Orion.
