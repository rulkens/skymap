# stars-rs — the Gaia star builder

The only star builder. It reads the paged Gaia DR3 CSVs, the GCNS 100 pc supplement and the
Hipparcos-2 bright-star patch, and writes the v2 octree the browser loads: the index
`public/data/star-catalog/v2/stars.bin` plus one `stars/<level>-<morton>.<hash>.bin` object per chunk
(`constellations.json` writes straight to the `--out` dir, unversioned). One bake serves every data
size; a tier picks its pool size at runtime.

It started as a speed-and-memory rewrite of a TypeScript builder, which has been retired (see git
history before the v2 port). Its far lower memory ceiling is why it is the builder: the TS build
needed ~16 GB to hold the full Gaia superset in a Node heap.

## Prerequisites

A Rust toolchain (stable, edition 2021). Install via [rustup](https://rustup.rs):

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

`Cargo.lock` is committed so the dependency graph is pinned.

## Usage

From the repo root:

```bash
npm run build-stars
```

which runs `tools/stars/bakeStars.ts`. It fills every path flag from the raw-data registry and spawns
`cargo run --release -- bake …`. The binary holds no default paths: every input and `--out` is a required flag
(missing or unknown flag exits 2), and `--pages <n>` is the one optional flag (a fast partial build). It reads the
`edenhofer-dust` L0 bricks from `--out`, so run it after `npm run build-dust-bricks`. stdout is one JSON line,
`{"stars","chunks","indexBytes","files"}`; logs go to stderr.

```bash
stars-rs bake --gaia-pages <dir> --gcns <f> --hip <f> --hip-xmatch <f> --famous-seed <f> \
  --constellation-lines <f> --constellation-overrides <f> --out <dir> [--pages <n>]
stars-rs fixtures --out <dir>   # the committed test octrees
```

Files are written chunks first, the index last, so an interrupted bake never leaves an index naming a
chunk that is not on disk.

## What the bake does

1. **Mean-flux aggregate.** Every octree row carries its subtree's summed linear flux; a blob record
   stores the subtree's **mean** star flux (`-2.5·log10(total_flux / star_count)`), so the 7-bit
   magnitude LUT sized for one star never clamps and flux is conserved across LOD. (`octree/aggregate.rs`)
2. **10-bit Morton grid.** `DEFAULT_MORTON_BITS = 10` → a 1024³ leaf grid. (`input/population/grid.rs`, `octree/morton.rs`)
3. **12 kpc distance cap.** `MAX_STAR_DISTANCE_PC = 12_000` drops far LMC/SMC and bad-parallax outliers
   before the grid is derived. (`input/population/assemble.rs`)
4. **GCNS supplement taper.** The faint nearby-dwarf supplement's outer shell is thinned from a
   keep-probability of 1 at 70 pc to 0 at 100 pc, with the coin a pure `splitmix64` hash of the star's
   Gaia DR3 `source_id`, so the decision is order-free. Known answer:
   `splitmix64(0) = 0xE220A8397B1DCDAF`, matching `tools/utils/random/splitmix64.ts`. (`input/taper.rs`)
5. **Build-time dereddening.** Every Gaia, GCNS and bright Hipparcos star sheds the Edenhofer dust
   column from the Sun before its absolute magnitude: G and BP−RP by the Babusiaux et al. 2018
   coefficients, Hp by k_Hp and B−V by 1/R_V (all in `input/dust.rs`). The column is `dustColumnTau.ts`
   step for step (1 pc midpoint rule, trilinear over the r8 L0 codes), pinned by the checked-in fixture
   `tests/fixtures/dust-column/`, which `dustColumnTau.rustFixture.test.ts` writes.
6. **Stratify, chunk, quantise.** Rows get a level by brightness, chunks are cut to the capacity
   bounds, columns quantise to the schema in `octree/wire/octree_format.rs`. The app's `octreeFormat.ts` owns the
   reader's constants; the committed fixtures prove this crate writes bytes it decodes.

### Duplicate-star rules

1. **Famous subtraction over Gaia ∪ HIP.** The famous-star seed carries two dedup keys, a Gaia
   `source_id` and a Hipparcos `HIP`, because the brightest famous stars saturate Gaia DR3 and are
   seeded by HIP with no Gaia id. The subtraction set is the union: the curated Gaia ids, the Gaia twin
   each famous HIP resolves to through the crossmatch, and the famous HIP companions subtracted directly
   in the bright-Hipparcos patch. A famous body never also appears as an ordinary catalog point.
   (`input/population/dedup.rs`: `famous_gaia_subtraction`; the ids come from the seed at bake time)
2. **Positional crossmatch-gap fallback.** A bright Hipparcos star missing from
   `hip2_best_neighbour`, or crossmatched to a source more than 1.5 mag fainter than Hp (a
   neighbour, as for β Lep), has no usable Gaia id, so its Gaia twin would survive as a duplicate
   next to the bright patch's HIP copy. The nearest bright Gaia source within 40 arcsec and 1.2 mag
   of Hp is taken as the twin and subtracted positionally. (`input/population/dedup.rs`:
   `positional_gap_subtraction`)

## Source layout

`main.rs` wires `cli.rs` (flags) to `bake.rs` (the pipeline). One folder per stage, each with its
`<stage>.rs` beside it (no `mod.rs`): `input/` (parse, dust, taper, seeded_input, `population/`), `octree/` (stratify,
aggregate, chunk, build, write_catalog, fixtures; `wire/` holds the byte layout and encoding),
`constellations/`, and `js/` (V8-exact math and JSON number formatting). `format.rs` is the LUT and grid
constants. File-shape rules: `.claude/rules/rust-file-shape.md`.

## Fixtures and tests

```bash
cargo test --release
```

The committed octrees in `tests/fixtures/star-octree/` (sets in `octree/fixtures.rs`) are baked from seeded
inputs; `fixtures_match_committed_files` re-bakes them in memory and byte-compares, and
`UPDATE_GOLDEN=1` rewrites them. The app's TS tests (`octreeFormat`, the chunk stream, `referenceStarCut`,
the fetch and deploy listers) decode the same files, so a writer change that the reader cannot take
fails on both sides. The other tests cover the JS-exact math (`js/math.rs`), Morton round-trips,
stratify and chunk invariants, the GCNS distance-unit boundary, the splitmix64 taper known-answer, and
the dust column against the TS fixture.
