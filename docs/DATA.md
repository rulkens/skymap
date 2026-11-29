# Skymap: data pipeline & catalogs

Read this before touching `tools/` parsers, catalog builders, fetchers, or anything under `data/`.

## Pipeline model

Raw catalog dumps under `data/raw/*` go through source-specific parsers in `tools/parsers/`, get cross-matched and deduplicated, and land in five binary formats under `public/data/`. The browser fetches a manifest at boot, resolves each logical filename to its content-hashed path, and streams the bytes into typed-array decoders that feed GPU buffers directly:

```
data/raw/*  ──parsers──▶  ParsedRecord[]  ──cross-match──▶  GalaxyCatalog  ──encode──▶  public/data/*.bin
                                                                                              │
                                                                                       manifest.json
                                                                                              │
                                                                                    R2 / static host
                                                                                              │
browser: fetch manifest ──▶ dataUrl() ──▶ decode*() ──▶ GPU vertex/index buffers ──▶ WGSL ──▶ canvas
```

Most sources also have a per-directory README under `data/raw/<source>/` with the byte-level provenance (upstream URL, licence, checksum, ReadMe). Where one exists this doc links it rather than repeating it.

## Binary formats

Eleven formats, each a magic + version header (the volume pyramid has no magic: a JSON sidecar plus headerless level files, versioned by its folder) followed by fixed- or variable-size records. A version bump makes the decoder reject old files loudly with a "regenerate" error rather than misread stale bytes; the fix is always to re-run the matching build command.

| Format | Magic        | Version | Contents                                                                                                                                                          | Authority                                                                      |
| ------ | ------------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| SKMP   | `0x504D4B53` | 10      | Galaxy point cloud: position, photometry, shape, stellar mass, baked angular bias weight (u8 at byte 55). 16-byte header + 64 bytes/galaxy.                       | [`galaxyCatalogFormat.ts`](../src/layers/galaxyCatalog/records/data/galaxyCatalogFormat.ts)   |
| SKST   | `0x54534B53` | 1       | Stars in a spatial octree, cell-quantized to 6-byte records; interior nodes carry flux-weighted aggregates as a built-in LOD mip. 64-byte header + 16 bytes/node. | [`starCatalogFormat.ts`](../src/data/starCatalog/starCatalogFormat.ts)         |
| SKOI / SKOC | ASCII   | 1       | Chunked octree container: 10-byte framing + JSON header + 24 B node rows + columnar records; one index per catalog, one object per chunk; chunks nest, and each object lists only the chunks rooted in its rows. A family is one row of data prefix, render schema, count stat and grid unit (`octreeFamilies.ts`). | [`octreeFormat.ts`](../src/data/octree/octreeFormat.ts) |
| CCAT   | `0x54414343` | 1       | Featured structures (clusters, superclusters). 16-byte header + 28 bytes/record.                                                                                  | [`structureCatalogFormat.ts`](../src/layers/structure/catalog/data/structureCatalogFormat.ts) |
| SCFD   | `0x44464353` | 3       | Self-describing scalar or vector field cube (density volumes, the CF4++ flow field). 96-byte header + f16 voxel array.                                            | [`scalarFieldFormat.ts`](../packages/shared/src/data/volume/scalarFieldFormat.ts)              |
| Volume pyramid | none (JSON sidecar) | `v1/` folder | Density volume: `<id>.json` (grid, box, per-level peaks) plus headerless level files `<id>.<astc6\|bc4\|r8>.L<1..3>.bin`, each level half the one before. Version is the folder. | [`VolumePyramidSidecar.d.ts`](../src/@types/data/volume/VolumePyramidSidecar.d.ts), [`volumePyramidFormats.ts`](../src/data/volume/volumePyramidFormats.ts) |
| FILA   | `0x414C4946` | 1       | DisPerSE filament skeleton as variable-length polyline strips. 16-byte header + strip-offset table + vertex array.                                                | [`filamentBinaryFormat.ts`](../src/layers/cosmicWebFilaments/filaments/data/filamentBinaryFormat.ts)      |
| SATG   | `0x47544153` | 1       | Earth-satellite SGP4 mean elements, columnar: ten f64 element columns, NORAD ids, class bytes, then names and COSPAR ids as a UTF-8 string table. 24-byte header. | [`writeSatelliteCatalog.ts`](../tools/utils/io/writeSatelliteCatalog.ts) |
| SHEL   | `0x4C454853` | 1       | Baked Local Bubble shell mesh: f16 or f32 positions + normals (pc, 4 components each) and u32 indices, frame tag and centre in a 32-byte header.                  | [`shellMeshFormat.ts`](../src/layers/localBubble/shell/data/shellMeshFormat.ts)               |
| STRM   | `0x4D525453` | 1       | Stellar-stream particles, GPU-ready: position, unit motion tangent, size, luminosity, colour t (Gaia BP−RP over a fixed span) and stream index, ten f32 per particle; meta sidecar `stellar_streams_meta.json`. 16-byte header + 40 bytes/particle. | [`stellarStreamsFormat.constants.ts`](../src/layers/stellarStreams/catalog/data/stellarStreamsFormat.constants.ts) |
| ASTB   | `0x42545341` | 1       | Numbered minor planets (MPCORB), columnar, row k = number k + 1: a (f32 AU), e and i, Ω, ω, M₀ (u24, ecliptic J2000 turns), H (u16), G and flags (u8: class, ABSENT placeholder for a missing number or a left-out orbit type 10) at one shared epoch; names in `asteroid-names.bin`, JPL SBDB diameters in `asteroid-diameters.bin`, MPC's terms in `mpcorb-header.txt`. 24-byte header + column directory + 23 bytes/row. | [`asteroidFormat.ts`](../src/data/asteroids/asteroidFormat.ts) |

## `public/data/` layout

Each format has its own `<family>/v<N>/` folder, where `N` is that format's current version. Hashed data files are `immutable` ([DEPLOY.md](DEPLOY.md), "Cache-Control + CORS"), so no CDN pairs stale bytes with new code; the folder carries the version so a bump writes new logical names, and the old files stay on R2 for tabs still on the old manifest:

- `galaxy-catalog/v10/`: `sdss-*`, `2mrs`, `glade-*`, `milliquas-*`, `desi-{deep,wedge,sgw}`, `famous` `.bin`
- `star-catalog/v1/`: `stars-{small,medium,large}.bin` (SKST, the `format: 'skst'` side of the A/B)
- `star-catalog/v2/`: `stars.bin` (the index) + `stars/<level>-<morton>.<hash>.bin` (one per chunk, named by its first root; a chunk packs several chunk roots' subtrees). Chunk names carry the bake's own content hash, so `build-data-manifest` neither hashes nor lists them. Chunks nest: the index names the chunks rooted in its own rows, each chunk names the next depth's, and the runtime resolves a chunk path straight through once its parent has decoded.
- `structure-catalog/v1/`: `structures.ccat` + `structures_meta.json`
- `scalar-field/v3/`: `flowfield`, `edenhofer-dust-*`, `mcpm-workbench` `.scfd`
- `volume-pyramid/v1/`: `<id>.json` and `<id>.<astc6|bc4|r8>.L<1..3>.bin` for `mcpm` and `polyphorm-2mrs`, plus level 0 as brick archives, `<id>.<fmt>.L0.idx` and `<id>.<fmt>.L0.p<N>.pack` per format ("Cosmic-web volumes" below)
- `filament/v1/`: `filaments{,-small}.bin`
- `local-bubble/v1/`: `local-bubble.shell`
- `stellar-streams/v1/`: `stellar-streams.bin` + `stellar_streams_meta.json`
- `asteroids/v1/`: `asteroids.astb` + `asteroid-names.bin` + `asteroid-diameters.bin` + `mpcorb-header.txt` (the MPCORB header, which MPC's terms require beside the data). The two `.bin` sidecars have no magic or version, and ride the ASTB folder and its slot; both are little-endian and sorted by MPC number for a binary search. Names ([`writeAsteroidNames`](../tools/utils/io/writeAsteroidNames.ts)): u32 count, u32 numbers, u32 offsets[count + 1] into a UTF-8 blob. Diameters ([`writeAsteroidDiameters`](../tools/utils/io/writeAsteroidDiameters.ts)): u32 count, u32 numbers, f32 diameter km, f32 geometric albedo (NaN where none), 12 bytes per measured asteroid the Layer can select.
- `live/v1/`: the nightly live datasets (satellites): a pointer `<id>.json` plus dated files under `files/<id>/<stamp>/` (stamp = build time to the minute). Untracked by design: neither hashed nor in the manifest, because the nightly Action publishes them (docs/DEPLOY.md, "Live datasets"). `dataUrl()` passes the unmanifested path through.

Loose JSON (`famous_galaxies_meta`, `famous_stars_meta`, `structures_meta`, `constellations`, `pgc_aliases`) and `images/` stay at the data root: no version gate, since their schemas evolve compatibly and `images/` is unhashed and path-stable.

[`allowDataFile`](../tools/deploy/r2/allowDataFile.ts) is the allow-list of exactly which files under `public/data/` are tracked, hashed, manifested, and synced to R2 (matched by basename so it survives the family/epoch nesting). A few files live in these folders without being tracked: in `galaxy-catalog/v10/`, `sdss.bin` and `glade.bin` are pre-tier inputs to DisPerSE, not runtime tiers; in `filament/v1/`, `filaments-sdss.bin` is the matching diagnostic input. A `.scfd` can also exist on disk with no `APP_SOURCE_REGISTRY` row yet, when a data pipeline ships ahead of its renderer wiring — the Edenhofer dust volume did this, but it still got an `allowDataFile` entry from day one (`/^edenhofer-dust-(small|medium|large)\.scfd$/`), so it was tracked, hashed and synced despite having no UI toggle. Only truly untracked-by-design files (the DisPerSE/diagnostic inputs above) skip `allowDataFile` entirely.

### Content hash + manifest

Every tracked file carries the first 8 hex characters of its SHA-256 content hash before its extension (`sdss-large.a3f19c2e.bin`), and `npm run build-data-manifest` writes `public/data/manifest.json` mapping logical path to hashed path. The pass is idempotent (re-running over unchanged bytes touches nothing), and it skips a `public/data/` that's a symlink: the `/link-data` case, where a linked tree belongs to the checkout that built it, and hash-renaming through the link would corrupt it out from under that checkout. Every build script that touches `public/data/` ends with `build-data-manifest`; a hand-run `tsx tools/…` invocation needs the same follow-up.

The manifest is written last, after every file it names, so a page load can never see a mixed-generation pairing (a stale `famous_galaxies_meta.json` against a fresh `famous.bin`).

The manifest cannot cover the one pairing that crosses the bundle: `npm run build-famous` also compiles famous galaxy names, by record index, into [`famousGalaxyNames.generated.ts`](../src/layers/galaxyCatalog/famousGalaxies/data/famousGalaxyNames.generated.ts), so a deployed app can meet a `famous.bin` from another build. [`famousGalaxyNamesFor`](../src/layers/galaxyCatalog/famousGalaxies/utils/famousGalaxyNamesFor.ts) guards it: when the record count differs from the table's length, the Layer warns once at commit and names no famous galaxy, rather than naming each one after its neighbour.

## Runtime loading

Boot fetches `<dataBaseUrl>/data/manifest.json` once with `cache: 'no-cache'` ([`dataManifest.ts`](../packages/shared/src/services/loading/dataManifest.ts)); every subsequent [`dataUrl(filename)`](../packages/shared/src/services/loading/fetchWithProgress.ts) call resolves the logical name through it, falling back to the identity path when the manifest doesn't name it (an unbuilt worktree, or the unhashed `images/` tree). [`dataBaseUrl()`](../packages/shared/src/utils/network/dataBaseUrl.ts) is empty in dev (Vite serves `public/data/*` at `/data/*`) and points at the R2 custom domain in production. See [docs/DEPLOY.md](DEPLOY.md) for how that env var is set.

Galaxy catalogs ship in three [`Tier`](../packages/shared/src/@types/data/Tier.d.ts) presets the user can hot-swap at runtime: `small` (~300k galaxies, mobile), `medium` (~600k, desktop default), `large` (~2.5M, opt-in full catalog). Per-source caps live on each entry's `tierTargets` in each Layer's `sources/` rows (galaxy catalogs: `src/layers/galaxyCatalog/sources/*.ts`), collected by [`src/compositions/appSources.ts`](../src/compositions/appSources.ts); [`tierTargets.ts`](../src/layers/galaxyCatalog/records/data/tierTargets.ts) is the single place both the fetcher and the builder read for the (source, tier) → filename mapping, so the URL and the on-disk layout can't drift apart.

For a fresh checkout, `npm run fetch-data` pulls the deployed `manifest.json` and everything it currently names (`--dry-run` lists the selection without downloading). It is the fastest path to real data. Everything from here on is for building the binaries yourself from raw catalog downloads, needed if you're changing a parser, adding a source, or want a build that isn't on R2 yet.

## Galaxy catalogs

Three real all-sky-ish surveys plus two supplementary point sets share the SKMP format. [`buildAllBins.ts`](../tools/catalog/buildAllBins.ts) parses each, runs [`crossMatch`](../tools/catalog/crossMatch.ts) with priority **SDSS > 2MRS > GLADE > DESI patches** (GLADE is itself a pre-merged compilation of 2MPZ + 2MASS XSC + HyperLEDA + GWGC + SDSS-DR12Q, so it only needs deduping against SDSS and 2MRS, not its own constituents), then writes one `.bin` per source per tier.

| Source     | Fetch                                                                                                                                     | Notes                                                                                                                                                                                |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SDSS       | manual SkyServer/CasJobs SQL export → `data/raw/sdss/`                                                                                    | see the SQL trap below                                                                                                                                                               |
| 2MRS       | [VizieR J/ApJS/199/26](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/ApJS/199/26) `table3.dat` → `data/raw/2mrs/2mrs_table3.dat` | fixed-width, byte offsets in the VizieR ReadMe beside it                                                                                                                             |
| GLADE v2.3 | [VizieR VII/281](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=VII/281) `glade2.3.dat` → `data/raw/glade/glade2.3.dat`             | fixed-width, ~800 MB, streamed rather than read whole (V8's ~512 MB string cap)                                                                                                      |
| Milliquas  | `npm run fetch-milliquas`                                                                                                                 | AGN/quasar compilation, bypasses cross-match (see gotchas)                                                                                                                           |
| DESI DR1   | `npm run fetch-desi` (four LSS `.fits` tracers) → [`data/raw/desi/README.md`](../data/raw/desi/README.md)                                 | three drill geometries (deep cone, dec-band wedge, Sloan Great Wall ellipsoid) defined in [`desiPatches.ts`](../tools/catalog/desiPatches.ts), each emitting its own untiered `.bin` |

Build everything with:

```bash
npm run build-all
```

With no flags it auto-detects the newest `Skyserver_*.csv` under `data/raw/sdss/` by mtime, plus the stable 2MRS/GLADE/Milliquas filenames, and silently skips whichever inputs aren't present, so downloading just one survey is a fine workflow. Override any input with `--sdss`, `--twomrs`, `--glade`, `--milliquas`, or `--out-dir`; `--glade-spec-only` drops GLADE's photo-z rows, `--glade-isotropic` drops SDSS-DR12-only GLADE rows (both optional); `--bias-weight angular|schechter|vmax|none` (default `angular`) picks the per-galaxy bias weight baked into byte 55, computed per tier file over that file's own rows, the sample the tier draws (see [`buildAllBins.ts`](../tools/catalog/buildAllBins.ts) for the full flag set).

### The SQL 500,000-row trap

```sql
SELECT
  p.objID, p.ra, p.dec, s.z,
  p.modelMag_u, p.modelMag_g, p.modelMag_r, p.modelMag_i, p.modelMag_z,
  p.expAB_r, p.expPhi_r, p.deVAB_r, p.deVPhi_r, p.fracDeV_r,
  p.petroR50_r, p.petroR90_r
FROM SpecObj AS s
JOIN PhotoObjAll AS p ON s.bestObjID = p.objID
WHERE s.class = 'GALAXY' AND s.zWarning = 0 AND s.z BETWEEN 0.001 AND 0.3
```

This matches roughly 970,000 spectra. The interactive SkyServer **SqlSearch** tool silently caps output at 500,000 rows with no error, and the dropped rows follow plate/database order. A real pull this way carved a survey-geometry-shaped hole straight through the Coma-supercluster bridge (declination +14°..22°). Use **CasJobs** instead (no row cap), or split the query into plate-range batches and concatenate the CSVs.

### Optional: real galaxy orientations

2MRS and GLADE ship no PA/axis-ratio columns, so by default those galaxies render with a deterministic hash-derived tilt (stable across reloads, not real). Two fetchers add measured ones, picked up automatically by the next `build-all`:

```bash
npm run fetch-2mass-xsc    # ~5 minutes; PA + axis-ratio for 2MRS, from the 2MASS XSC
npm run fetch-hyperleda    # multi-hour; PA + axis-ratio for GLADE, from HyperLEDA
```

The pre-computed HyperLEDA cache shipped from R2 is deliberately partial (~52k of GLADE's ~1.5M unique PGCs; see the `hyperleda.pa` entry in [`rawDataRegistry.ts`](../tools/utils/io/rawDataRegistry.ts)), so an incomplete local run is not broken. To use it instead of running the fetcher:

```bash
mkdir -p data/raw/hyperleda
curl -L -o data/raw/hyperleda/hyperleda_pa.csv.gz https://skymap-data.rulkens.com/data/hyperleda_pa.csv.gz
gunzip data/raw/hyperleda/hyperleda_pa.csv.gz
```

Both fetchers are optional; the renderer works without them.

### Local-volume distance override

Inside `CUTOFF_MPC = 30` ([`localVolumeCutoff.ts`](../tools/catalog/localVolumeCutoff.ts)) the pipeline replaces the cz-derived position with a redshift-independent measured distance, checked in this order ([`catalogDistanceFor.ts`](../tools/catalog/catalogDistanceFor.ts)):

1. a curated seed (`data/seeds/local_volume_distances.seed.json`, registry key `localvolume.distances`) keyed by 2MASS XSC designation, for the handful of blueshifted galaxies CF4 and HyperLEDA both miss;
2. Cosmicflows-4's `table2.dat` (55,877 rows), by PGC;
3. HyperLEDA's `mod0` distance modulus, by PGC.

The catalogued spectroscopic z is stored separately on the `.bin` (byte 56) so the InfoCard still shows the published redshift even when the position uses the override. 2MRS rows get a PGC (needed for the CF4/HyperLEDA lookups) via a `2MASX → PGC` crosswalk patched in from GLADE during `buildAllBins`; famous/SDSS rows without a PGC fall through to the plain cz path. A blueshifted row with no measured distance is placed in its true sky direction at `|cz|/H0` rather than mirrored through the origin. Full design: [`docs/superpowers/specs/completed/2026-05-27-local-volume-distances.md`](superpowers/specs/completed/2026-05-27-local-volume-distances.md).

CF4's raw tables and the flow-field velocity cube share one upstream download; the full fetch/build/maintainer flow for both lives in [`data/raw/cf4/README.md`](../data/raw/cf4/README.md).

## Famous galaxies (curated atlas)

A small hand-curated catalog of well-known galaxies (Messier + NGC greatest-hits, 81 rows) ships as its own `Source`, searchable via Cmd+K with curated names and pre-processed transparent-WebP thumbnails. Most thumbnails come from the famous-galaxy curator (`npm run curate-famous`); the rest fall back to a Wikipedia → DESI Legacy auto-fetch. Credits are recorded in `data/seeds/famous_curated_overrides.json` and summarised in [ATTRIBUTIONS.md](../ATTRIBUTIONS.md).

```bash
npm run build-tiers            # the survey .bin files (build-famous's own docblock requires this order)
npm run fetch-famous-images    # downloads + processes thumbnails; idempotent, --force to re-fetch
npm run build-famous           # public/data/galaxy-catalog/v10/famous.bin + famous_galaxies_meta.json + famousGalaxyNames.generated.ts
```

To add a galaxy, edit `data/seeds/famous_galaxies.seed.json` (`id`, `names`, `ra`/`dec`, `distanceMpc`, `diameterKpc`, `type`, `description`) and re-run the last two steps, then commit the regenerated `src/layers/galaxyCatalog/famousGalaxies/data/famousGalaxyNames.generated.ts`. That table compiles each galaxy's id and names into the bundle in `famous.bin` record order, so cards, labels and `famous-<id>` links name a galaxy before the sidecar loads; the sidecar keeps the description, type and calibration. Skip this section entirely for survey-only data; the renderer works without `famous.bin`.

A parallel curated list of well-known stars follows the same seed → build shape: `data/seeds/famous_stars.seed.json` and `data/seeds/sun.seed.json` (one schema, one catalog each) drive `npm run build-famous-stars`, which emits a generated render table per seed (`famousStars.generated.ts`, `sun.generated.ts`, in `src/layers/starCatalog/bodies/`) plus, over both seeds together, the Gaia/Hipparcos dedup ids and the shared `famous_stars_meta.json` sidecar.

## Featured structures (clusters, superclusters)

[`buildStructures.ts`](../tools/structures/buildStructures.ts) reads the MCXC X-ray cluster catalog and the MSCC supercluster catalog, filters each to a manageable set (mass/richness thresholds), lets curated anchors from `data/seeds/structure_anchors.seed.json` win over any catalog entry that falls inside their exclusion sphere, and writes the CCAT pair.

Seed rows state `distance`, `physicalRadius` and `apparentRadius` as `{ "value": n, "unit": "pc" | "kpc" | "Mpc" }`, so a compact structure is written in its natural unit; the parser rejects an unknown unit and `lengthToMpc` converts at the two readers (`buildStaticAnchorStructures`, `buildStructures`).

Two seed fields belong to the Milky Way categories (those whose registry `scale` is `milkyWay`): `nebulaKind` (`emission` | `reflection` | `planetary` | `supernova-remnant` | `dark`) is required on a `nebula` row and rejected elsewhere; `source` (a survey, paper or bibcode) is required and non-empty on every Milky Way row and says where its distance and radii came from. `source` is build-time documentation, never read at runtime.

Any seed row may carry `wikipedia`, the exact English Wikipedia article title (canonical, after redirects) that the info card links to; it is never derived from the name, and a row without one shows no link.

```bash
npm run fetch-structures    # MCXC + MSCC from CDS VizieR, verifies .sha256
npm run build-tiers         # structures build reads the same public/data/ tree
npm run build-structures    # structures.ccat + structures_meta.json
```

Provenance for each source catalog: [`data/raw/mcxc/README.md`](../data/raw/mcxc/README.md), [`data/raw/mscc/README.md`](../data/raw/mscc/README.md).

## Filaments (DisPerSE)

The filament skeleton is computed offline by [DisPerSE](https://disperse.readthedocs.io/) (Sousbie 2011), which extracts the persistent ridges of the Delaunay-tessellation density field. The default build runs `delaunay_3D → mse → skelconv` at a 5σ persistence cut with 2 smoothing passes, against the **2MRS + GLADE** subset. SDSS is excluded by default because its wedge footprint dominates the density field at the survey edges, and DisPerSE locks onto those boundaries instead of the real cosmic web (confirmed empirically via an SDSS-only diagnostic build).

```bash
# Install DisPerSE; ensure delaunay_3D, mse, skelconv are on $PATH.
npm run build-tiers        # so the .bin catalogues exist first
npm run build-filaments    # public/data/filament/v1/filaments.bin
```

Flags: `--cut N` (persistence sigma, default 5), `--smooth N` (default 2), `--sources csv` (subset of `sdss,2mrs,glade`, default `2mrs,glade`), `--output path` (for diagnostic builds that shouldn't clobber the canonical file). Skip this step if you don't want filaments; the renderer treats a missing `filaments.bin` as optional. The skeleton is shared across all three galaxy tiers rather than tier-matched, since the cosmic web extends well beyond what the small tier's decimated sample shows.

## Stars (Gaia DR3)

```bash
npm run build-stars
```

Consumes `data/raw/gaia/`: paged Gaia DR3 CSVs, the GCNS 100 pc supplement, the Hipparcos-2 bright-star patch. It emits the v2 octree under `star-catalog/v2/`: the index `stars.bin` and one object per chunk, from one bake that serves every tier (a tier picks the pool size at runtime, not a file). Chunks are written before the objects that name them and the index last, so an interrupted bake leaves the previous index pointing at its own chunks. The bake re-chunks the rows left above the chunk roots until the index fits a chunk's own two bounds (32,768 records, 2,048 rows), so the object fetched before first paint stays small however large the catalog grows (2026-10-11 bake: index 145 rows / 9,067 records / 80 KB, 993 chunks two deep). Magnitudes and colours enter the bake snapped to the frozen LUT bin centres, so each blob's flux sums exactly what its records draw. The full build holds the Gaia superset in memory at once, so the npm script raises Node's heap to 16 GB (`NODE_OPTIONS=--max-old-space-size=16384`); the first full v2 bake peaked at 10.85 GB RSS and took 111 s.

The Rust port, `npm run build-stars-rs` (requires a Rust toolchain), still emits the v1 SKST tiers under `star-catalog/v1/`; a v2 port is its own later plan. It shares the TypeScript builder's encode/quantize/tier pipeline but is not byte-identical: it adds two dedup rules the TypeScript reference doesn't have, so its output subtracts a few more stars from the same inputs. The TypeScript build stays the reference implementation the Vitest suite exercises. See [`tools/stars-rs/README.md`](../tools/stars-rs/README.md) for the parity contract and the constellation-resolution stage it also runs.

## Cosmic-web volumes

MCPM and Polyphorm (2MRS) are stored as a `volume-pyramid/v1/` pyramid: three levels at 1/2, 1/4 and 1/8 of the native grid, each in three encodings (ASTC 6x6, BC4 and r8) so the browser takes the smallest one its GPU can sample as a 3D texture. The workbench cube stays a single SCFD. Both pyramid builds read the whole-grid block-mean `.npy` levels (`_d2`, `_d4`, `_d8`), so the mean is taken first and the log second: `encodeVolumeLevel` logs every level against the native peak, never against its own. The renderer's presentation model (palette, contrast, exposure) is per entry in `src/layers/cosmicWebDensity/sources/*.ts`.

- **MCPM Cosmic Web** (`mcpm`): from the SDSS DR17 Cosmic Slime VAC. The Python extraction happens once per VAC release; contributors curl the pre-extracted `mcpm_sdss_d{2,4,8}.npy` and run `npm run build-mcpm`; the native `_d1` for the bricks stays on the maintainer's machine. Full flow in [`data/raw/mcpm/README.md`](../data/raw/mcpm/README.md).
- **Polyphorm (2MRS)** (`polyphorm-2mrs`, hidden by default): a locally-run Polyphorm export (folder `2026-08-13_13-33-58`) converted by `tools/volumes/extractPolyphormExport.py` into `polyphorm_2mrs_d{1,2,4,8}.npy` under `data/raw/polyphorm/`, then `npm run build-2mrs` (and `build-2mrs-bricks` for the native d1). Those inputs exist only on the owner's machine (the d2 file is about 430 MB); mirroring them is on the backlog. The build zeroes raw values below one threshold (4.71397), the same at every level: it drops the near-empty voxels that would otherwise cost size without showing.
- **Level 0 as bricks** (`tools/volumes/buildVolumeBricks.ts`; spec `superpowers/specs/completed/2026-11-26-volume-detail-region-design.md` §4–§5): the native grid is never one file. It is cut into 48³-voxel bricks (`VOLUME_BRICK_EDGE`, a whole number of 6x6 and 4x4 blocks) that the app streams only around the camera, as the detail region ([RENDERER.md](RENDERER.md)). The brick grid starts at the dataBox origin, `ceil(dims / 48)` bricks per axis: MCPM 14 x 24 x 14 (4704 bricks), 2MRS 10 x 10 x 10 (1000). The builder requires x and y of the dataBox to be multiples of 48; z is not (MCPM 648, 2MRS 464), so the last z layer is zero-padded, by 24 voxels for MCPM and 16 for 2MRS, and the runtime clamps every region box to the data so the filter never reads the padding. A brick is exactly the bytes of one `writeTexture` of a 48³ box in its format, encoded like L1–L3 (the field's `zeroBelowRaw` clamp, then the log against the native peak), so a region sample needs no gain. A brick whose r8 codes are all 0 is empty: a zero-length index entry and no bytes in any pack (the runtime writes the format's `zeroBlock` from `volumePyramidFormats.ts` instead). Every other brick is one gzip member (level 9), inflated on its own after a Range read. Per format the bricks form one archive in the shared `archiveFormat.ts` layout (the surface tiles' format), keyed by brick id `bx + nx · (by + ny · bz)`, parts capped at 16 MiB; `volumeBrickArchivePath` names the files for the builder and the runtime alike.
- **The brick builds** (`npm run build-mcpm-bricks`, `npm run build-2mrs-bricks`, each ending in `build-data-manifest`; basisu as below) read the native `_d1.npy` that both extractors now write beside the downsampled tiers: `mcpm_sdss_d1.npy` (712 x 1200 x 728 f32, 2.49 GB) and `polyphorm_2mrs_d1.npy` (1200 x 752 x 960 f32, 3.47 GB). Both are over `readFileSync`'s 2 GiB, so the builder reads only the header and then one x-slab one brick wide at a time with positioned reads. It refuses a file whose dtype or shape differs from the field row's `gridDims`, and one whose peak (over the whole file) differs from the row's `nativePeak`, since the encoding scale would be wrong. Each slab is encoded once per format and cut into bricks; before writing a format's parts the builder deletes that field's old parts, and it ends with a table of bricks, occupied bricks, packed bytes, parts and seconds per format. Both d1 files are over wrangler's 300 MiB cap and are **not mirrored to R2**, so the brick builds run only on the owner's machine; mirroring the inputs is on the backlog. The spec estimates about 264 MB hosted for both fields' three formats; the builder's table is the real number.
- **Crop rule and guard**: each field stores only the box that holds visible data, with its origin on the 8-voxel grid and dims in multiples of 96 x 96 x 8, so every level is a whole number of 6x6 and 4x4 blocks. The builder checks the rule, and fails if more than 0.1% of L1's visible voxels fall outside the box.
- **basisu** is a maintainer tool, not an npm dependency: `brew install basis_universal` (v2.50.0). ASTC runs `-ldr_6x6 -tl -effort 3 -ktx2_no_zstandard` and BC4 runs `-dds -dds_format BC4 -linear`, both as a 2D array of z-slices; the builder strips the container and keeps the bare blocks.
- **MCPM workbench** (`mcpm-workbench`, hidden, no UI toggle): a durable home for cubes promoted from the `packages/mcpm-workbench/` dev tool. Export in the workbench UI, drop the `.npy`+`.json` pair into `data/raw/mcpm-workbench/`, then `npm run promote-mcpm-workbench -- --stem <stem>`, which imports it via the same `buildRhizomeVolume()` and copies the sidecar to the committed pointer `data/seeds/mcpm_workbench_promoted.json`. Its trace-mass total sat a uniform ~9.28× below the reference VAC (measured before the 2026-11-25 weight fix, not re-measured since); a three-stage investigation ruled this a documented provenance offset in the reference VAC itself, after eliminating every ported quirk, structural cause, and f16-accumulation explanation. See [`docs/research/mcpm-trace-mass-offset.md`](research/mcpm-trace-mass-offset.md). A sidecar from a run on a visitor-loaded catalog file also carries `provenance.catalog.user_file`.

An **Edenhofer parsec-scale dust volume** already ships three tiered `.scfd` files (`edenhofer-dust-{small,medium,large}.scfd`, tracked by `allowDataFile`) with no `APP_SOURCE_REGISTRY` row yet. The data pipeline landed ahead of its renderer wiring, so don't be surprised to find the files without a UI toggle.

The **CF4++ flow field** (`flow`) shares the same SCFD wrapper format but is a velocity overlay, not a density volume (`type: 'flow'`, not `'volume'`): `flowfield.scfd`, built from the Courtois 2025 CF4++ ensemble via `npm run build-flow-field`. Full fetch/build/maintainer flow in [`data/raw/cf4/README.md`](../data/raw/cf4/README.md).

## Solar system & Earth imagery

Planet/moon/ring textures and Earth's imagery are gitignored raw pulls with committed README + checksum sidecars, following the same registry pattern as the catalogs. `npm run fetch-textures` (~1.4 GB full pull; `--dev` for a ~7 MB subset) plus `npm run fetch-eox` (EOX s2cloudless tiles, populates `data/raw/eox/`) feed `npm run build-textures` and `npm run build-surface-tiles` (hours for a full bake; `--dev` stops at z5 and skips the EOX and GeoDanmark bands; `--body <id>`, default `earth`, selects a `SURFACE_BODY_BAKES` row). The GeoDanmark z14–19 harvest under `data/raw/geodanmark/` has no fetcher yet — it's a manual demo pull (see its README) — so a fresh checkout without it falls back to EOX's z13 floor over Søndermarken until one is added. Provenance: [`data/raw/textures/README.md`](../data/raw/textures/README.md), [`data/raw/eox/README.md`](../data/raw/eox/README.md), [`data/raw/geodanmark/README.md`](../data/raw/geodanmark/README.md).

Earth's whole-globe base texture and its surface tile pyramid are two publications of one Blue Marble month (a 21600×10800 equirect and eight 21600×21600 quadrants, ~421 MB). The month is chosen once in [`bmngVintage.ts`](../tools/utils/io/bmngVintage.ts) and every registry path, upstream URL, and attribution string reads it from there. The tile layer falls back to the base outside its baked window, so a vintage split between the two would draw a visible seasonal seam along the tile frontier.

### Live clouds

`tools/cloud-bake-rs` (Rust) bakes a global cloud-opacity map for any UTC day from NASA GIBS VIIRS swaths and mosaics and from geostationary infrared (GIBS, EUMETView), gap-filled and matched to the static `cloud_combined_8192.tif`. `npm run fetch-cloud-inputs -- --confirm` pulls the baseline TIFF and the twelve Blue Marble 2004 months (~400 MB, `data/raw/textures/`; the ice mask uses the month of the bake date) from Skymap's R2 mirror of them, never NASA, and refuses any file `textures.sha256` does not pin (the mirror: `Cloud bake inputs` in [DEPLOY.md](DEPLOY.md)), then `npm run bake-clouds -- --out <file.webp>` writes an 8192×4096 grey lossy WebP and prints one JSON summary line; the exit code says whether to retry (3) or page a human (2, 4). Downloads cache per day in `data/raw/clouds/cache/`. `npm run build-live-clouds` bakes yesterday, writes the three tiers under a dated `live/v1/` folder and moves the pointer; the nightly Live datasets workflow runs it, and the app tries that map before the built-in one. CLI, exit codes and cache layout: [`tools/cloud-bake-rs/README.md`](../tools/cloud-bake-rs/README.md); upstreams and licences: [`data/raw/clouds/README.md`](../data/raw/clouds/README.md).

### Planet and moon positions (JPL Horizons)

Each planet's position is its Keplerian row plus a fitted correction series that matches JPL DE to ≤ 1,000 km over 1900–2100; each Jupiter and Saturn moon, Neptune's Triton and Proteus, and Uranus's Miranda, Ariel, Umbriel, Titania and Oberon, matches to the same bound relative to its parent. The bodies, their Horizons centres and steps live in one table, `tools/bodies/horizonsBodies.ts`. `npm run fetch-horizons` pulls ICRF vectors (gitignored) into `data/raw/horizons/<centre>/<id>.csv`, named by the row id — the planets are 1-day heliocentric, 8 × ~3 MB in `500@10/`; the moons are centred on Jupiter (`500@599/`), Saturn (`500@699/`), Neptune (`500@899/`) or Uranus (`500@799/`) at ≤ P/16, ~8.5M rows — and `npm run build-ephemeris-corrections` fits them into the committed `src/layers/body/bodies/ephemerisCorrections.generated.ts`. A moon's correction is a mean-anomaly series added before Kepler (it stays on its conic, so its trail stays centred) plus a small Cartesian residual. Each row carries its own out-of-span policy: planets hold the edge value, moons switch the correction off before 1900 and after 2100. Regenerate after any element-row or frame change. The exact query is in [`data/raw/horizons/README.md`](../data/raw/horizons/README.md).

The Voyagers ride the same fetch but not the fit: `voyager1`/`voyager2` rows (targets `-31`/`-32`, daily Sun-centred state vectors from the first Horizons sample, 1977-09-06 and 1977-08-21, to 2099-12-31) are not in `FITTED_BODIES`. `fetch-voyager-windows` adds the launch sample, `500@10/<id>.dense.csv` (Sun-chain state, 1 h within ±60 d and 1 min within ±2 d of each encounter), and the DE441 pair per encounter: the craft against the system barycentre (`500@5`–`500@8/<id>.csv`) and the barycentre against the Sun (`500@10/<bary>.<date>.csv`), plus the craft against each body centre for closest approach. Horizons' Sun-chain craft vectors use the craft file's own planet positions, up to 13,600 km off DE441 at Neptune, so the build blends each encounter onto DE441 (full within ±20 d, cosine taper to ±120 d): that blend is the Voyagers' entry in `tools/bodies/sampledTrackRefinements.ts`, and their `dense` flag on the fetch row merges in the windows. `build-sampled-tracks` runs `tools/bodies/buildSampledTracks.ts` over every `HORIZONS_BODIES` row with state vectors (body ids after `--` bake only those rows; an unknown id is an error), then the manifest step. `build-mission-events` runs `tools/missions/buildMissionEvents.ts`, which emits `MISSION_EVENTS` (`missionEvents.generated.ts`, sorted): launches from `voyagerLaunches.ts`, flybys measured from the body-centre fetch (`id`, `targetId`, `closestKm` from the centre), and boundary and milestone instants as cited literals in `tools/bodies/voyagerMilestones.ts` (day-precision ones sit at 00:00 UTC; the termination-shock days and the Pioneer 10 pass are marked UNSURE there). The track build merges, decimates to a 1 km Hermite tolerance and writes one `public/data/sampledTrack.<id>.bin` per body (the `sampled-tracks` R2 family, so each hashes and syncs to R2); the Layer that owns a body loads its file. In a worktree whose `public/data` is a symlink the manifest step skips, so the new file is served by its logical name until the owning checkout rebuilds the manifest.

### Earth surface tile pyramid

The bake emits `public/data/images/earth-tiles/v11/albedo/<z>/<x>/<y>.webp`: 512 px lossy WebP tiles whose alpha channel doubles as the land mask, plus two sidecars, `index.txt` (one path per line) and `manifest.json` (the flat band list every product's planner filters by `builtFrom`). `npm run build-surface-tiles` is idempotent per tile (a tile whose output already exists is skipped, byte-identical, on a re-run) and refuses to write `index.txt`/`manifest.json` at all if any tile the prior index promised is missing on disk, leaving both untouched — an interrupted or partially-deleted bake never advances the pointer to half-baked data ([`buildSurfaceTiles.ts`](../tools/textures/buildSurfaceTiles.ts)).

The tiling is equirectangular: level `z` spans `512 << z` texels of width, i.e. `2^z` columns of tiles ([`surfaceTileParams.ts`](../src/layers/body/surfaceTiles/format/data/surfaceTileParams.ts)). The whole-globe base textures sit on the same ladder (small tier z2, medium z3, large z4), and the runtime planner only streams tiles finer than the session's base level. Three bands fill the pyramid, all baked the same way — deepest level from a `SurfaceImagerySource`, coarser levels a 2x2 average read back off disk: Blue Marble globally at z3–z7; EOX s2cloudless regional insets at z8–z13, harvested at z13 for the named boxes in [`eoxRegions.ts`](../tools/fetch/eoxRegions.ts) and underfilled from Blue Marble at box margins, with its colour matched to Blue Marble below 2 km and separately for land and water ([`colourMatchedImagerySource.ts`](../tools/textures/colourMatchedImagerySource.ts)), so the band transition holds while EOX keeps its own finer detail; and a GeoDanmark orthophoto band at z14–z19 over Søndermarken, Copenhagen, harvested at z19 with its bbox snapped to the z14 tile grid so the z14–z18 pyramid is closed (every parent has all four children, no underfill needed — see [`data/raw/geodanmark/README.md`](../data/raw/geodanmark/README.md)). Refinement past z7 happens only inside a region box, and past z13 only inside the GeoDanmark patch.

The same three bands carry a second product, **height**: `earth-tiles/v11/height/<z>/<x>/<y>.webp`, a lossless 129² Terrain-RGB WebP with a custom `SHGT` RIFF chunk carrying the header ([`heightTileFormat.ts`](../src/layers/body/surfaceTiles/format/data/heightTileFormat.ts)), baked over the albedo bands' own boxes and levels from ETOPO 2022 30″ globally, `skadi` 1″ under the EOX boxes, and DHM/Terræn 0.4 m under the GeoDanmark patch (`npm run fetch-height`; one README per source under `data/raw/`). Each pixel encodes `code = R·65536 + G·256 + B` against a single global 0.1 m grid (`heightM = HEIGHT_CODE_OFFSET_M + code · HEIGHT_CODE_STEP_M`); a per-tile scale would break bit-exact shared edges. Three rules make displacement crack-free and are easy to break silently: every post is addressed by its GLOBAL lattice index, so two adjacent tiles write the same computed float on their shared column; a coarser level takes its posts from the children already on disk by plain every-other-post decimation, never an average, so a parent is bit-identical to its children at shared points ([`bakeHeightLevel.ts`](../tools/textures/bakeHeightLevel.ts)); and every post is quantised onto the grid BEFORE the `SHGT` header's bounds are derived from it, so the header always describes exactly the posts the file stores. These hold inside a band: where two bands meet, posts come from different sources and differ, by up to 5.7 km at z3–z7 where the EOX band's sea floor meets the global band's flattened ocean, and the patch skirts hide the step ([RENDERER.md](RENDERER.md)). Inside a band a post must depend only on its position, which is why `skadiHeightSource` gates on whole-degree cells rather than the region box. Bands therefore bake deepest-first in one invocation, which is also what nests z7 global under the z8 skadi tiles. ETOPO's bathymetry is not clamped at the source: the bake flattens each connected water component to its lowest shore and the largest one — the world ocean — to exactly 0, so an enclosed basin keeps its own level (the Dead Sea at −430 m, no Great-Lakes pit) — though where the land mask disagrees with ETOPO's own water (the Caspian and Black Sea shores baked to −131 m and −541 m against a true ≈−28 m and 0 m), a land post under deep ETOPO water donates its depth as the shore level; the rule is under review (spec §4.4).

At runtime [`surfaceTileStream.ts`](../src/layers/body/surfaceTiles/stream/subsystems/surfaceTileStream.ts) fetches the manifest (any failure degrades to the base globe, never an error), then streams tiles through a 256-slot LRU atlas (8192 px, 512 px slots) at 4 concurrent fetches. On R2 the tiles are immutable and bulk-uploaded via rclone; any re-bake that changes pixels bumps the `TILE_PREFIX` version, and the day-cached manifest uploads last ([`syncR2.ts`](../tools/deploy/syncR2.ts), [DEPLOY.md](DEPLOY.md)). Earth tiles never appear in the data `manifest.json`, so `npm run fetch-data` skips them by construction; dev serves whatever `public/data/images/earth-tiles/` holds locally.

A third product, **night**, rides the global band only: `earth-tiles/v11/night/<z>/<x>/<y>.webp` at z3–z7, baked from NASA Black Marble 2016 at 500 m (eight 21600² quadrants, `fetch-textures`, read by `quadrantImagerySource` just like the BMNG set; `data/raw/textures/README.md`). It is sRGB colour like albedo, built into the pyramid by the same 2x2 average, with no underfill. Its source must reach the band's own z7, and `--product night` bakes it alone while the manifest keeps the other products' provenance. Black Marble stops at z7 because 500 m is its native resolution; nothing below that is invented. Mostly-black tiles pack small: 10,912 night tiles in 11 archive files, 41.2 MB, against albedo's 116.0 MB for the same levels (measured 2026-11-06).

**Archives.** After the loose tiles are baked, `build-surface-tiles` packs each product level into `<prefix>/<product>/z<N>.idx` plus `z<N>.p<K>.pack` files (~70k loose files become 169 archive files, which is why the deploy and the runtime both stopped handling tiles one by one). The runtime reads a tile with one HTTP Range request into the pack, located through the level's index ([`createArchiveTileSource.ts`](../src/layers/body/surfaceTiles/stream/load/createArchiveTileSource.ts)); the loose `.webp` tree stays on disk as the packer's input and is no longer served. The byte layout lives in [the design spec](superpowers/specs/completed/2026-11-05-surface-tile-archives-design.md#the-archive-format) and [`archiveFormat.ts`](../src/data/archive/archiveFormat.ts), not here. `npm run build-surface-tiles -- --body <id> --pack-only` re-packs from the loose tiles already on disk without re-baking anything. **No published file ever changes**: changed or added tiles in a product's level mean a new prefix, because one added tile shifts every offset after it and archives are cached `immutable`; a new product's archives are new files and may join a published prefix ([DEPLOY.md](DEPLOY.md), "Earth tile versioning").

#### Adding an EOX region

A fresh bake gets this right; adding a region to a baked pyramid does not, because the idempotent bake skips every tile already on disk. The global z3–z7 height tiles above the new region were baked without its z8 children, so they stop nesting. Register the region, `fetch-eox` it, `fetch-height -- --skadi`, then:

1. Bump `TILE_PREFIX`, clone the old tree to the new prefix (`cp -Rc`) and rewrite `index.txt` to it. Leave the old tree for rollback.
2. Bake once, which adds the new tiles and points the manifest at the new prefix.
3. Delete the z3–z7 height tiles above every z8 height tile the old tree lacks, then bake again to rebuild them on their children.

A region adjacent to a baked one also leaves stale z8–z12 parents and z13 halo tiles: delete those too before the second bake. R2 steps are in [DEPLOY.md](DEPLOY.md).

### Surface horizon (terrain shadows)

A derived product, **horizon**, sits beside height in each body's tile tree: `<prefix>/horizon/<z>/<x>/<y>.webp`, 258 x 258 lossless RGBA holding 16 horizon-angle sectors per post on height's own 129 x 129 lattice, a zero-byte file for a flat tile. Each post is marched from the heights two levels finer, so a band's horizon runs two levels above its heights (`[min - 2, max - 2]`, no coarser than z2, a manifest row of its own) and a leaf reads z + 2 density up to there. A tile with no height tile under it is not baked and has no height data of its own; the runtime reads its ancestor, so shadows cast into it from across a regional band's edge come out at the ancestor's coarser density. It is baked from the height archives only (`builtFrom.horizon`, `sourceId: 'derived:height'`), so it follows height's prefix. Tool, flags and output details: [`tools/textures/surfaceHorizon/README.md`](../tools/textures/surfaceHorizon/README.md).

```
npm run build-surface-tiles -- --body <b>   # height
npm run bake-horizon -- --body earth|moon|mars
```

**Bake order is height, then horizon, then pack**; the horizon tool packs its own archives. **Re-bake rule:** a height re-bake re-bakes horizon over the changed area grown by the march radius (about 12 degrees of arc; the march is capped at 30), since a tile's shadows come from terrain well outside it. Where a height tile is missing the read falls back to its deepest ancestor, and to 0 m where no level has it. The resume skip cannot tell an older tile format apart: clear `<prefix>/horizon/` before a re-bake that changes it. The tool also writes the whole-globe horizon images (`public/data/images/textures/<body>-horizon-<px>.webp`), small and medium only, half the width the tier's px name says, because posts, not texels, are the resolution; the horizon kind is capped at medium (Moon: 1.4 and 6.0 MB), since surface tiles take over up close.

### Mars surface sources

`npm run build-surface-tiles -- --body mars` bakes `mars-tiles/` from files fetched by hand (no fetchers yet), one README each: MOLA 463 m heights and Viking MDIM 2.1 232 m colour globally ([`data/raw/mola/`](../data/raw/mola/README.md), [`data/raw/viking/`](../data/raw/viking/README.md)), and HiRISE 1 m DTM + 25 cm ortho pairs at the rover sites under `data/raw/hirise/{gale,jezero,gusev,meridiani-endeavour}/`. All are equirectangular on the 3,396,190 m sphere with areoid-relative heights; the bake adds +6,190 m to land them on the scene's 3,390 km datum. The strip-layout MOLA, Viking and Gale DTM files are read through tiled COG copies (each README records the `gdal_translate` line), because a window read on a strip TIFF decodes whole rows (~14 s per Viking box against ~9 ms on the COG). MOLA's copy is also Float32, since sharp clamps signed 16-bit samples to 0. The Gusev, Endeavour and Jezero orthos are grey; all four sites, Gale's colour mosaic included, are colour-matched to Viking at bake time. A worktree reaches the rasters through per-file symlinks to main's `data/raw/`, never a directory symlink, so the READMEs stay committable. Viking is de-shaded at bake time with the fixed-sun values in [`marsAlbedoRecipe.ts`](../tools/textures/surfaceBodies/marsAlbedoRecipe.ts); its fitted-sun successor is tuned in [`tools/albedo-bench/`](../tools/albedo-bench/README.md) and saved to `marsAlbedoRecipe.json`, which the bake does not read yet.

### Moon surface sources

`npm run build-surface-tiles -- --body moon` bakes `moon-tiles/` from two files fetched by hand, one README each: the LROC WAC 100 m grey mosaic ([`data/raw/lroc/`](../data/raw/lroc/README.md)) and LOLA 118 m heights ([`data/raw/lola/`](../data/raw/lola/README.md)). Both are equirectangular on the 1,737,400 m sphere; the bake adds +400 m to land LOLA on the scene's 1,737,000 m datum. Both are read through tiled COG copies, and the strip-layout originals were deleted after conversion (each README keeps the URL and the `gdal_translate` line). LOLA's copy is Float32 metres, for the same sharp reason as MOLA's. WAC is a morphologic mosaic shot at 55–75° incidence, lit from the east west of lon −90° and from the west east of it (a subsolar point on the equator ~72° of longitude away, measured in the LROC README), so it is de-lit against LOLA under that subsolar photo Sun at bake time; above ~65° latitude its cast shadows hide detail nothing can recover. Worktrees reach the rasters through per-file symlinks, as for Mars.

## Eye (`tools/eye/`)

`npm run build-eye` ([`buildEyeAssets.ts`](../tools/eye/buildEyeAssets.ts)) turns the hand-made inputs under `data/raw/eye/` (registry keys `eye.*`, provenance in [`data/raw/eye/README.md`](../data/raw/eye/README.md)) into `public/data/eye/`, the one place the eye Layer and the [eye bench](../packages/eye-bench/README.md) read from, through `dataUrl('eye/…')`. Unversioned folder: the names are fixed, so once hashed a change ships as new bytes under the same logical name. **Not on R2 yet:** no `DATA_FAMILIES` row claims `eye/` until the owner rules the licences [ATTRIBUTIONS.md](../ATTRIBUTIONS.md) leaves open (the switch in [`dataFamilies.ts`](../tools/deploy/r2/dataFamilies.ts); the rows wait in [`eyeDataFamilies.ts`](../tools/deploy/r2/eyeDataFamilies.ts)), so the files stay unhashed and local, and a deployed build 404s on them. `eye/cells/` (HFseg1-derived cell meshes, published there by the cell pipeline's `useCandidate.py`, [`packages/eye-bench/scripts/cells/`](../packages/eye-bench/scripts/cells/README.md), and the chromatin cube by `bakeChromatinCube.py`) is local for good: HFseg1 states no data licence.

- `eye/whole-eye.glb`: the Blender export `rloct/whole-eye-de98-shell.glb` (`packages/eye-bench/scripts/blender/whole_eye.py`), copied as is. The renderer parses glTF itself (`parseEyeGlb`): node `outer shell` split by material (`cornea front`, then `sclera outer` with the optic nerve's primitives drawn as sclera), `iris` and `lens` for the fitted surfaces, and the nodes each sub-layer owns (`eyeSubLayers.constant.ts`; the muscle nodes are optional). Baking to `.mesh` would need that parser and the Layer's mesh reads rewritten for no gain.
- `eye/iris-polar-relief.png` (`deriveIrisRelief.py`), `eye/sclera-disc.png` and `eye/nerve-sheath.png` (both `growScleraVessels.py`; the sheath's chart is copied beside it as `eye/nerve-sheath.json`): RGBA PNG, **alpha is relief data**, never coverage. Re-encoded losslessly with sharp and checked byte-for-byte on all four channels in the build ([`encodeRgbaPngLossless`](../tools/utils/eye/encodeRgbaPngLossless.ts)); lossy WebP is out, and never pass sharp `effort` (it quantises to a palette).
- `eye/retina-material.png`, `eye/retina-relief.png` + `eye/retina-material.json`: the retina's material (`buildRetinaMap.py`, registry `eye.retinaMaterial`, `eye.retinaRelief`, `eye.retinaDisc`; layout and decode in [the scripts README](../packages/eye-bench/scripts/README.md), "Retina map"), halved from 4096² to 2048² by 2x2 means ([`bakeRetinaAssets`](../tools/eye/bakeRetinaAssets.ts)): two 4096² RGBA8 textures are 128 MB on the GPU before mips. Alpha is data in both (optical depth, height), never premultiplied; the albedo is averaged in linear light and the relief's normals as vectors, renormalised. The JSON is the sidecar's decode constants and projection, read by the shader as pipeline overrides, so they always match the texels they came with. Follow-up: block compression (BC7 / ASTC) would let the full 4096² ship.
- `eye/fovea-detail.png`: the fovea's capillary net for a close look (`buildFoveaDetail.py`, `python3 -I`, registry `eye.foveaDetail`), 1400² RGBA8 over 2.8 mm on the pit at 2 µm per texel, about 20 s: OCTA-500 subject 10334's superficial capillaries and its labelled large vessels (`eye.retinaOct`, so run `buildRetinaOct.py` first) traced into a graph, each edge smoothed with its junctions pinned and given a tapering radius, then rasterised exactly as a signed wall distance plus radius; the deep plexus as its blood chord, softened by its measured depth; and a ring closing the FAZ. The shader (`retina.wesl` `foveaCapillaries`) draws the tubes sharp at any zoom and reads the deep sheet a second time where the view meets it, so the two sheets slide. Re-encoded losslessly like the maps above; the bake's span, ranges and depths are mirrored in the shader and the Blender reference (`eyeFoveaDetail.parity.test.ts`).
- `eye/tissue-map.png`: the meridian tissue map (`buildTissueMap.py`, registry `eye.tissueMap`) for the cut face, re-encoded the same way; every channel is data (ids in R are read unfiltered). Its layout and id table are not shipped: they are hand-mirrored in `shaders/eye/cutFaceFragment.wesl` and `eyeTissues.constant.ts`, pinned to the generator by `eyeTissueMap.parity.test.ts`.
- `eye/muscle-detail.png`: the extraocular muscles' tiling fine detail (`buildMuscleDetail.py`, registry `eye.muscleDetail`), generated from a fixed seed with no input, re-encoded the same way; every channel is data. Fetched on the muscles' first draw.
- `eye/retina-oct-layers.r16`, `eye/retina-oct.<astc6|bc4|r8>.L<0-2>.bin`, `eye/retina-oct-flow.png` + `eye/retina-oct.json`: the retina's real layers around the fovea, from OCTA-500 subject 10334 (registry `eye.retinaOct`; [`bakeRetinaOct`](../tools/eye/bakeRetinaOct.ts)). The numeric half runs first, by hand, in Python (`python3 -I packages/eye-bench/scripts/buildRetinaOct.py`, about 15 s, `--selftest` for the flatten round trip), since its non-local-means denoise needs scikit-image. The `.r16` holds six 304² uint16 boundary depths (ILM to BM, 1/64 scan row per code, 1.1 MB). The volume is 300 x 300 x 160 voxels (9.87 x 9.87 x 3.125 µm), flattened to the smoothed BM so the layers run level, z-slices en face; each mip is the headerless bytes of one `writeTexture` in a volume-pyramid format, x and y rounded up to whole blocks (L2 is 75² texels: 78² in ASTC 6x6, 76² in BC4). L0: ASTC 6.4 MB, BC4 7.2 MB, r8 14.4 MB; a device fetches one format, about 7.3, 8.2 or 16.4 MB with its mips. The flow PNG holds the two capillary plexuses' OCTA flow shares (R superficial, G deep) on the volume's x y grid. The JSON carries the placement (pit centre from the relief bake's sidecar, so the layers land on the relief's pit; nasal = +x), the decode and the un-flatten formula. Without the derived files the build stops with an error naming the script to run: the Layer cannot load without `retina-oct.json`.
- `eye/env/environments.json` + `<id>.cube.f16`, `<id>.json`, `<id>.preview.png`: the environment bake copied verbatim, only what the index lists. Absent index: skipped with a message.

Re-run it whenever a raw input is regenerated (`blender/whole_eye.py`, `bakeEnvironments.py`, `growScleraVessels.py`, `deriveIrisRelief.py`, `buildRetinaMap.py`, `buildRetinaOct.py`, `buildFoveaDetail.py`, `buildTissueMap.py`, `buildMuscleDetail.py`). It only adds or replaces files under `eye/` and never removes one, so a dropped environment leaves its old files behind. In a worktree whose `public/data` is a symlink it writes through the link into the main checkout and prints that; the manifest pass skips the link, so once the eye ships `dataUrl` passes the unhashed names through until the main checkout runs `build-data-manifest`.

## Scene reconstruction (`tools/scene-recon/`)

A second, offline pipeline turns Danish open data into 3D scenes of one place, Søndermarken in Copenhagen. Its inputs are the Skråfoto oblique aerial frames (`npm run fetch-skraafoto`, [`data/raw/skraafoto/README.md`](../data/raw/skraafoto/README.md)), the DHM Punktsky LiDAR tiles (`npm run fetch-dhm`, [`data/raw/dhm/README.md`](../data/raw/dhm/README.md)) and the GeoDanmark orthophoto. Each bake works on one scene group (`--group <id>`) and writes under `public/data/geo3d/groups/<id>/` with a `manifest.json`, registered in `scenes.json`:

| Command               | External program                         | Output       |
| --------------------- | ---------------------------------------- | ------------ |
| `npm run bake-lidar`  | PDAL                                     | `points.bin` |
| `npm run bake-splats` | Brush (`brush-cli`), PROJ                | `splats.bin` |
| `npm run bake-mesh`   | COLMAP (workspace layout only), OpenMVS  | `mesh.glb`   |
| `npm run crop-mesh`, `npm run repack-atlas` | none                 | a cropped `mesh.glb` with a re-packed atlas |

The camera poses come from the flight's own metadata, so nothing is feature-matched: the LiDAR cloud projected into the known poses is the sparse model. These outputs are read by the `tools/scene-workbench/` dev tool. The app itself ships one of them: the cropped mesh, copied to `data/raw/meshes/soendermarken/mesh.glb` and baked by `npm run build-meshes` like any other mesh body ([its README](../data/raw/meshes/soendermarken/README.md)). Licences of the inputs and of the programs: [ATTRIBUTIONS.md](../ATTRIBUTIONS.md), "Skråfoto and the Søndermarken scan".

## Hand-typed values and where they come from

Some of what the app shows was typed by hand and has no fetcher. [ATTRIBUTIONS.md](../ATTRIBUTIONS.md) ("Hand-typed data") has one entry per file; this is the detail, as found on 2026-10-07.

- **`data/seeds/planet_facts.seed.json`** (the fact sheet on each body's card, 43 rows). No source is recorded per value; they are rounded textbook figures held as display strings. The nine planet rows were compared with NASA's [Planetary Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) (last updated 18 March 2025) and agree to the rounding shown, except: Jupiter's gravity (seed 2.53 g, NASA 2.36), Saturn's gravity (1.07 g against 0.916), Saturn's moons (146 against 274), Saturn's distance (9.54 AU against 9.57), Neptune's distance (30.1 AU against 30.18) and gravity (1.14 g against 1.12), Pluto's gravity (0.063 g against 0.071) and mean temperature (−232 °C against −225). The seed was not changed. The 34 rows for moons, spacecraft and other bodies were not compared with anything. The file has no `source` field: `buildPlanetFacts.ts` copies every field of a row into the generated table, so adding one changes what the app compiles.
- **Voids and groups** (`data/seeds/structure_anchors.seed.json`). Clusters come from MCXC and superclusters from MSCC, but the 3 voids and 16 groups exist only as hand-placed rows of this seed, as do the 15 clusters and 8 superclusters that override a catalogue row. A row holds a position, a distance, a physical and an apparent radius and a paragraph, and no reference. Treat every radius of a void or group as an editorial choice, not a measurement.
- **Zone of Avoidance band** (`src/layers/zoneOfAvoidance/shell/data/zoneOfAvoidanceShell.ts`). The four shape constants (inner radius 3 Mpc, outer radius 380 Mpc, half-width 10° at the bulge and 3° at the anticentre) are, in the file's own words, "visual-pass placeholders". They come from no survey mask or extinction map.
- **`data/seeds/local_volume_distances.seed.json`.** Each row's `method` field names its source (most were looked up in NED).
- **`data/seeds/famous_stars.seed.json`, `sun.seed.json`.** Typed by hand; no source per value.

## Data-refresh re-run orders

Every refresh shares one shape: fetch, build, then `npm run sync-r2-secure` from the **main worktree only** (a worktree's `data/` is its own; see the deploy doc). The sync step is the deploy path, covered in [docs/DEPLOY.md](DEPLOY.md).

| Data changed           | Fetch                                           | Build                                                            |
| ---------------------- | ----------------------------------------------- | ---------------------------------------------------------------- |
| CF4 distances          | `fetch-cf4`                                     | `build-tiers` (`2mrs.bin`, `glade-*.bin`)                        |
| Clusters/superclusters | `fetch-structures`                              | `build-structures` (after `build-tiers`)                         |
| DESI                   | `fetch-desi`                                    | `build-tiers` (`desi-{deep,wedge,sgw}.bin`)                      |
| Planet textures        | `fetch-textures` (`--dev` for a subset)         | `build-textures`                                                 |
| Planet + moon positions | `fetch-horizons`                                | `build-ephemeris-corrections` (commits a generated `.ts`, no R2 sync) |
| Voyager 1/2 tracks     | `fetch-horizons -- voyager1 voyager2` + `fetch-voyager-windows` | `build-sampled-tracks -- voyager1 voyager2` (`sampledTrack.<id>.bin`) + `build-mission-events` (generated `missionEvents.generated.ts`) |
| 2026 QQ8 track         | `fetch-horizons -- 2026-qq8`                    | `build-sampled-tracks -- 2026-qq8` (`sampledTrack.2026-qq8.bin`) |
| Earth surface tiles    | `fetch-textures` + `fetch-eox` + `fetch-height` | `build-surface-tiles` (`--dev` for a quick z5 pass, albedo only) |
| Live clouds            | `fetch-cloud-inputs` (once; `build-live-clouds` runs it) | `build-live-clouds` (`live/v1/` pointer + yesterday's three dated `earth-clouds-grey-*.webp` tiers; the Action uploads them, no `sync-r2`) |
| Stars                  | `fetch-gaia`                                    | `build-stars` (`star-catalog/v2/` index + chunks)                 |
| Satellites             | `fetch-celestrak` (daily, by the Action)        | `build-satellites` (`live/v1/` pointer + dated `satellites.satg`; the Action uploads them, no `sync-r2`) |
| Stellar streams        | `fetch-vasiliev2021` + `fetch-galstreams`       | `build-stellar-streams` (`stellar-streams/v1/`)                  |
| MCPM density volume    | `data/raw/mcpm/` `.npy` tiers (README there)    | `build-mcpm` (`volume-pyramid/v1/mcpm.*`), then `build-mcpm-bricks` (`mcpm.*.L0.*`; owner's machine, needs `mcpm_sdss_d1.npy`) |
| 2MRS density volume    | the owner's Polyphorm export + `extractPolyphormExport.py` | `build-2mrs` (`volume-pyramid/v1/polyphorm-2mrs.*`), then `build-2mrs-bricks` (`polyphorm-2mrs.*.L0.*`; owner's machine, needs `polyphorm_2mrs_d1.npy`) |
| Asteroids              | `fetch-mpcorb` (MPC rewrites it daily) + `fetch-sbdb-diameters` (`-- --force` to refresh) | `build-asteroids` (`asteroids/v1/`)                              |

Raw files and built artefacts are gitignored; only provenance READMEs and `.sha256` sidecars are committed. Two small deterministic bakes are the exceptions and live in git under `public/`: the MSDF font atlases in `public/fonts/` (`npm run build-fonts`) and the split-sum environment-BRDF LUT in `public/lut/` (`npm run build-env-brdf-lut`). Full-resolution texture and tile builds run post-merge from the main worktree.

## Adding a new raw data source

1. **Per-catalog subdir** under `data/raw/<catalog>/` (lowercase, single word). No loose files at `data/raw/` root.
2. **Register every file** in [`tools/utils/io/rawDataRegistry.ts`](../tools/utils/io/rawDataRegistry.ts). Keys are dotted-lowercase `<catalog>.<artifact>` (e.g. `'cf4.table2'`); dynamically-named outputs register the directory as `<catalog>.dir` and consumers `join()` the rest. Fill in `kind: 'file' | 'directory'`, `source: 'committed' | 'gitignored'`, a one-line `description`, optional `upstream`, `fetcher`, `readme`.
3. **Consume via the registry**: `rawDataPath('<catalog>.<artifact>')`, never `resolve('data/raw/...')`.
4. **`.gitignore` exception** only for a non-standard committed file. `/data/**` is re-included by `!/data/raw/**/README.md`, `!/data/raw/**/*.sha256`, `!/data/raw/fonts/*.ttf`, and `!/data/seeds/*.json`, so a new catalog's README + checksum sidecar track with a plain `git add`. Add a dedicated `!` line only for a file none of those cover (the vendored `constellations.lines.json` is the existing example).
5. **Provenance README** at `data/raw/<catalog>/README.md`: upstream URL, columns/byte layout, fetch date, checksum.

Reference fetchers: [`tools/fetch/fetchHyperLeda.ts`](../tools/fetch/fetchHyperLeda.ts), [`tools/fetch/fetch2massXsc.ts`](../tools/fetch/fetch2massXsc.ts). Wiring a new source into the renderer, rather than just registering its raw files, is a bigger surface; the `add-data-source` skill maps that.

## Catalog gotchas

- **2MRS** (Huchra 2012) has only near-IR photometry: J→magG, H→magR, K→magI. Local Group galaxies have negative cz; never filter `cz > 0`.
- **GLADE v2.3** has no orientation columns of its own; PGC (bytes 1-7) is the cross-match key into HyperLEDA for real PA/axis-ratio.
- **2MRS** has no PA in its own table; the 2MASS XSC's `sup_phi`/`sup_ba` supply it, cross-matched by 2MASS ID.
- **SDSS** CSV column set is whatever the SkyServer SQL query returned, in whatever order. The parser reads the header, not fixed positions.
- **2MRS `objID` in the `.bin` is the PGC number**, patched in from GLADE's 2MASX→PGC crosswalk during `buildAllBins`; `objID = 0` means no match.
- **Blueshifted rows without a measured distance** are placed in their true direction at `|cz|/H0` via the local-volume seed. Never let a negative-z row mirror to the antipode.
- **Milliquas bypasses cross-match on purpose**: a Milliquas AGN point and its GLADE host galaxy at the same sky position are physically different objects (nucleus vs integrated host light), and Milliquas is already deduplicated upstream against its parent surveys. It still runs through the famous-seed dedup separately, so a famous galaxy's active nucleus doesn't double-render.

Always consult the upstream ReadMes beside each catalog (e.g. `data/raw/2mrs/J_ApJS_199_26_ReadMe`, `data/raw/glade/VII_281_ReadMe`) for byte offsets when extending a parser.
