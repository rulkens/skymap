/**
 * `RAW_DATA` — single source of truth for every raw-data file the build pipeline
 * consumes, keyed dotted-lowercase `<catalog>.<artifact>`. Consumers call
 * `rawDataPath(key)` rather than hand-writing `data/raw/...`, so a file move is
 * a one-line edit here and `RawDataKey` rejects a bad key at compile time.
 *
 * `source`: `'committed'` = in git, so a missing file means a broken repo;
 * `'gitignored'` = fetcher output, so a missing file means "run the fetcher".
 * `kind: 'directory'` covers dynamic filenames (chunks, tier variants): consumers
 * `join()`. Build artefacts are outputs, not registered. */

import { resolve } from 'node:path';

import { BMNG_MONTHS } from './BMNG_MONTHS.ts';
import { BMNG_VINTAGE } from './bmngVintage.ts';

/** One Blue Marble 2004 equirect row; the twelve registry keys below are literal so `RawDataKey` stays closed. */
function bmngMonthRow(index: number) {
  const { stamp, baseUrl, label } = BMNG_MONTHS[index]!;
  const file = `world.topo.bathy.${stamp}.3x21600x10800.jpg`;
  return {
    path: `data/raw/textures/${file}`,
    kind: 'file',
    source: 'gitignored',
    description: `NASA Blue Marble Next Generation, ${label} topo+bathymetry equirect, 21600x10800 JPG (NASA media guidelines, credit NASA Earth Observatory). The app's Earth base texture when it is the BMNG_VINTAGE month (also the --dev source for the tile bake); every month is the cloud bake's ice-mask source (npm run fetch-cloud-inputs).`,
    upstream: `${baseUrl}${file}`,
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  } as const;
}

export type RawDataEntry = {
  readonly path: string;
  readonly kind: 'file' | 'directory';
  readonly source: 'committed' | 'gitignored';
  readonly description: string;
  readonly upstream?: string;
  readonly fetcher?: string;
  readonly readme?: string;
  /** `upstream` is a catalogue page that blocks scripted downloads; `fetchTextures` skips it. */
  readonly manualDownload?: true;
};

export const RAW_DATA = {
  // ─── 2MRS — Huchra+ 2012 ───────────────────────────────────────────────

  '2mrs.table3': {
    path: 'data/raw/2mrs/2mrs_table3.dat',
    kind: 'file',
    source: 'committed',
    description:
      '2MASS Redshift Survey table 3 — fixed-width galaxy records (positions, J/H/K mags, cz).',
    upstream: 'https://tdc-www.harvard.edu/2mrs/',
    readme: '2mrs.readme',
  },
  '2mrs.readme': {
    path: 'data/raw/2mrs/J_ApJS_199_26_ReadMe',
    kind: 'file',
    source: 'committed',
    description: 'VizieR ReadMe for 2MRS — byte-offset specs the table-3 parser relies on.',
  },
  '2mrs.xsc-pa': {
    path: 'data/raw/2mrs/2mass_xsc_pa.csv',
    kind: 'file',
    source: 'committed',
    description:
      '2MASS XSC sup_phi position-angle pull, keyed by 2MASS XSC ID. Cross-matched into 2MRS rows.',
    fetcher: 'tools/fetch/fetch2massXsc.ts',
  },

  // ─── GLADE v2.3 — Dálya+ 2018 ──────────────────────────────────────────

  'glade.v23': {
    path: 'data/raw/glade/glade2.3.dat',
    kind: 'file',
    source: 'committed',
    description:
      'Galaxy List for the Advanced Detector Era (GLADE v2.3) — fixed-width all-sky compilation.',
    upstream: 'https://glade.elte.hu/',
    readme: 'glade.readme',
  },
  'glade.readme': {
    path: 'data/raw/glade/VII_281_ReadMe',
    kind: 'file',
    source: 'committed',
    description: 'VizieR ReadMe for GLADE v2.3 — byte-offset specs for the parser.',
  },

  // ─── REGALADE v2 — Tranin+ 2026 ─────────────────────────────────────────

  'regalade.dat': {
    path: 'data/raw/regalade/regalade.dat',
    kind: 'file',
    source: 'gitignored',
    description:
      'REGALADE v2 all-sky galaxy compilation to 2000 Mpc — 348-byte fixed-width, 71.5 M rows, ~25 GB gunzipped. Manual download, see README.',
    upstream: 'https://cdsarc.cds.unistra.fr/ftp/J/A+A/706/A284/regalade.dat.gz',
    readme: 'regalade.readme',
  },
  'regalade.readme': {
    path: 'data/raw/regalade/J_A+A_706_A284_ReadMe',
    kind: 'file',
    source: 'gitignored',
    description: 'VizieR ReadMe for REGALADE — byte-offset specs the parser relies on.',
    upstream: 'https://cdsarc.cds.unistra.fr/ftp/J/A+A/706/A284/ReadMe',
  },

  // ─── HyperLEDA — orientation + designation cross-walk ─────────────────

  'hyperleda.pa': {
    path: 'data/raw/hyperleda/hyperleda_pa.csv',
    kind: 'file',
    source: 'gitignored',
    description:
      'HyperLEDA meandata pull, keyed by PGC — diameter and position-angle for GLADE orientation. Intentionally partial cache (~52k/1.5M PGCs).',
    fetcher: 'tools/fetch/fetchHyperLeda.ts',
  },
  'hyperleda.pa-gz': {
    path: 'data/raw/hyperleda/hyperleda_pa.csv.gz',
    kind: 'file',
    source: 'committed',
    description:
      'Gzipped copy of `hyperleda.pa`, shipped to R2 so contributors without the full fetcher cache can still run the GLADE orientation step.',
  },
  'hyperleda.famous-cache': {
    path: 'data/raw/hyperleda/hyperleda_famous_cache.tsv',
    kind: 'file',
    source: 'committed',
    description:
      'HyperLEDA per-galaxy pull for the curated Famous list — names, alt designations, distance modulus.',
  },
  'hyperleda.designations-dir': {
    path: 'data/raw/hyperleda',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Holds `hyperleda_designations_chunk_*.csv` from the PGC-alias builder. Each chunk is a paginated slice of HyperLEDA designations.',
    fetcher: 'tools/fetch/buildPgcAliases.ts',
  },

  // ─── SDSS — manual SkyServer SQL export ────────────────────────────────

  'sdss.skyserver': {
    path: 'data/raw/sdss/Skyserver_SQL_full_2026-08-12.csv',
    kind: 'file',
    source: 'committed',
    description:
      'Active SDSS SkyServer CSV export. Auto-picked by mtime from data/raw/sdss/Skyserver_*.csv at build time; this entry pins the current file. ' +
      'Complete DR17 pull (970,067 rows incl. petroR50_r/petroR90_r), fetched in plate-range batches — a single SqlSearch query silently truncates at ' +
      "500k rows and carved a fake dec +14..22 hole through the Coma supercluster (the pre-2026-08 file was that truncation; don't re-fetch unbatched).",
  },
  'sdss.dir': {
    path: 'data/raw/sdss',
    kind: 'directory',
    source: 'committed',
    description:
      'SDSS SkyServer CSV exports. The build pipeline auto-picks the newest matching `Skyserver_*.csv` from here.',
  },

  // ─── Clusters (curated featured structures) ───────────────────────────

  'structures.seed': {
    path: 'data/seeds/structure_anchors.seed.json',
    kind: 'file',
    source: 'committed',
    description:
      'Hand-authored seed list of featured galaxy clusters, superclusters, and voids. Drives the structure-coverage POI build.',
  },

  'localvolume.distances': {
    path: 'data/seeds/local_volume_distances.seed.json',
    kind: 'file',
    source: 'committed',
    description:
      'Hand-curated redshift-independent distances (Mpc) for blueshifted local-volume galaxies that CF4 and the partial HyperLEDA cache both miss. Keyed by 2MASS XSC designation; consumed by the local-volume distance override in buildAllBins.',
  },

  // ─── Famous (curated catalog) ──────────────────────────────────────────

  'famous.seed': {
    path: 'data/seeds/famous_galaxies.seed.json',
    kind: 'file',
    source: 'committed',
    description:
      'Hand-authored seed list of well-known galaxies (M31, M33, NGC 253, …). Drives the famous-galaxy build + image fetcher.',
  },
  'famous-stars.seed': {
    path: 'data/seeds/famous_stars.seed.json',
    kind: 'file',
    source: 'committed',
    description:
      'Hand-authored seed list of well-known stars (Sirius, Betelgeuse, Proxima, …). Drives the famous-stars build (generated render table + meta sidecar) and the Gaia dedup.',
  },
  'sun.seed': {
    path: 'data/seeds/sun.seed.json',
    kind: 'file',
    source: 'committed',
    description:
      'The Sun, in the same schema as the famous-stars seed: its own catalog, so "famous stars off" cannot take the descent\'s aim point with it. Drives the same build (generated render table + the shared meta sidecar).',
  },
  'planet-facts.seed': {
    path: 'data/seeds/planet_facts.seed.json',
    kind: 'file',
    source: 'committed',
    description:
      'Hand-authored fact sheets for every Solar-System body (planets + moons). Drives the planet-facts build (generated BODY_FACTS table for the InfoCard).',
  },
  'famous.curated': {
    path: 'data/seeds/famous_curated_overrides.json',
    kind: 'file',
    source: 'committed',
    description:
      'Hand-curated override index produced by the famous-galaxy curator UI — per-galaxy crop/orientation tweaks.',
  },
  'famous.wikipedia-cache': {
    path: 'data/raw/famous/wikipedia_famous_cache.json',
    kind: 'file',
    source: 'committed',
    description:
      'Wikipedia metadata pull for the famous-galaxy entries — source URLs + descriptions.',
    fetcher: 'tools/famous/fetchFamousImages.ts',
  },
  'famous.source-cache-dir': {
    path: 'data/raw/famous/source-cache',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Persistent download cache for curator source images, keyed by sha256(url). Lets resume / re-curation / the thumb backfill reuse a fetched original instead of re-downloading. Populated on first fetch by tools/famous/sourceImageCache.ts.',
  },

  // ─── Cosmicflows-4 (DM density volume; per-galaxy distances pending) ──

  'cf4.density-mean': {
    path: 'data/raw/cf4/d_mean_CF4pp.npy',
    kind: 'file',
    source: 'gitignored',
    description:
      'CF-4 mean DM density cube (Float32 .npy). Shipped to R2; downloaded when build-flow-field needs it.',
    upstream: 'https://edd.ifa.hawaii.edu/CF4calculator/',
  },
  'cf4.vfield-mean': {
    // Maintainer slices this out of the npz once per release alongside
    // d_mean_CF4pp.npy:  `unzip -j CF4pp_mean_std_grids.npz v_mean_CF4pp.npy`.
    // It is the Cartesian mean-velocity field (km/s) on the same 128^3
    // supergalactic grid as the density cube; buildFlowField packs the two
    // into flowfield.scfd.  Gitignored + R2-hosted, same as the density mean.
    path: 'data/raw/cf4/v_mean_CF4pp.npy',
    kind: 'file',
    source: 'gitignored',
    description:
      'CF-4 mean Cartesian velocity field (km/s, .npy). Sliced from CF4pp_mean_std_grids.npz; packed with the density mean into flowfield.scfd by build-flow-field.',
    upstream: 'https://projets.ip2i.in2p3.fr/cosmicflows/',
  },
  'cf4.vfield-npz': {
    // The same upstream 167 MB ensemble that d_mean_CF4pp.npy is sliced from.
    // The flow build slices v_mean_CF4pp + d_mean_CF4pp out of it. Registering
    // it once here (rather than under a parallel cf4pp/ dir) keeps a single
    // source of truth for the npz. Maintainer-only: never committed, never
    // synced to R2.
    path: 'data/raw/cf4/CF4pp_mean_std_grids.npz',
    kind: 'file',
    source: 'gitignored',
    description:
      'CF4++ mean/std velocity + density ensemble (Courtois 2025). Six 128^3 arrays over a 1000 Mpc (physical, not Mpc/h) supergalactic box; build-flow-field packs v_mean_CF4pp + d_mean_CF4pp into flowfield.scfd.',
    upstream: 'https://projets.ip2i.in2p3.fr/cosmicflows/',
  },
  'cf4.dir': {
    path: 'data/raw/cf4',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Cosmicflows-4 raw-data directory. Holds the density .npy + future per-galaxy distance table.',
  },
  'cf4.table2': {
    path: 'data/raw/cf4/table2.dat',
    kind: 'file',
    source: 'gitignored',
    description:
      'CF-4 homogenised distance table (Tully+ 2023, ~55,877 rows). Fixed-width ASCII. Downloaded by fetchCosmicflows4.',
    upstream: 'https://cdsarc.cds.unistra.fr/ftp/J/ApJ/944/94/table2.dat',
    fetcher: 'tools/fetch/fetchCosmicflows4.ts',
    readme: 'cf4.readme',
  },
  'cf4.readme': {
    path: 'data/raw/cf4/ReadMe',
    kind: 'file',
    source: 'gitignored',
    description:
      'CDS Vizier ReadMe for J/ApJ/944/94 — column-offset spec for table2.dat. Downloaded alongside the table.',
    upstream: 'https://cdsarc.cds.unistra.fr/ftp/J/ApJ/944/94/ReadMe',
    fetcher: 'tools/fetch/fetchCosmicflows4.ts',
  },
  'cf4.sha256': {
    path: 'data/raw/cf4/table2.dat.sha256',
    kind: 'file',
    source: 'committed',
    description:
      'SHA-256 sidecar for table2.dat — committed so the parser can detect truncated or stale downloads.',
    fetcher: 'tools/fetch/fetchCosmicflows4.ts',
  },

  // ─── MCPM Cosmic Web (SDSS DR17 Cosmic Slime VAC) ─────────────────────

  'mcpm.dir': {
    path: 'data/raw/mcpm',
    kind: 'directory',
    source: 'gitignored',
    description:
      'MCPM-extracted SDSS Cosmic Web tiers — `mcpm_sdss_d{2,4,8}.npy` (mirrored to R2) and the native `mcpm_sdss_d1.npy` (2.49 GB, maintainer only) for buildVolumeBricks.ts. Produced once per VAC release by the Python extractor.',
  },

  // ─── Edenhofer local dust volume ───────────────────────────────────────

  'edenhofer.dir': {
    path: 'data/raw/edenhofer',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Edenhofer et al. 2024 parsec-scale dust map raw-data directory — holds the 3.25 GB mean_and_std_healpix.fits plus the official interp2box.py/interp2lbd.py resamplers.',
  },
  'edenhofer.cache-dir': {
    path: 'data/raw/edenhofer/cache',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Per-tier mean/std .npy cubes produced by tools/volumes/extractDustCube.py (edenhofer_{mean,std}_{128,256,384}.npy), consumed by tools/volumes/buildDustVolume.ts.',
  },

  // ─── Local Bubble shell surface (O'Neill+ 2024) ───────────────────────

  'localbubble.shell': {
    path: 'data/raw/localbubble/ONeill2024_LocalBubble_ShellProperties_A0.5.fits',
    kind: 'file',
    source: 'gitignored',
    description:
      "O'Neill+ 2024 Local Bubble shell surface at the fiducial A_0.5' edge threshold — one BINTABLE row per HEALPix Nside=256 direction (786,432 rows × 216 B), carrying the shell's radius, inner/outer walls, thickness and normal along that sight line. The surface is star-shaped (one radius per direction).",
    upstream: 'https://doi.org/10.7910/DVN/INB1RB',
    fetcher: 'tools/fetch/fetchLocalBubble.ts',
    readme: 'localbubble.readme',
  },
  'localbubble.readme': {
    path: 'data/raw/localbubble/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Local Bubble shell table — upstream DOI, licence, column layout and the frame its angles are in.',
  },

  // ─── Stellar streams: Sagittarius N-body (Vasiliev+ 2021), galstreams ─

  'vasiliev2021.stars': {
    path: 'data/raw/vasiliev2021/stars.txt',
    kind: 'file',
    source: 'gitignored',
    description:
      'Vasiliev, Belokurov & Erkal 2021 present-day Sagittarius snapshot (with LMC): 200,000 star particles, one whitespace row each — galactocentric position and velocity, sky position, distance, stripping time.',
    upstream: 'https://zenodo.org/records/4300977',
    fetcher: 'tools/fetch/fetchVasiliev2021.ts',
    readme: 'vasiliev2021.readme',
  },
  'vasiliev2021.readme': {
    path: 'data/raw/vasiliev2021/readme.txt',
    kind: 'file',
    source: 'gitignored',
    description:
      "The snapshot's own readme — column list, units and the galactocentric frame (Sun at x = −8 kpc). Extracted alongside stars.txt.",
    upstream: 'https://zenodo.org/records/4300977',
    fetcher: 'tools/fetch/fetchVasiliev2021.ts',
  },
  'streams.wikipedia-cache': {
    path: 'data/raw/streams/wikipedia_streams_cache.json',
    kind: 'file',
    source: 'committed',
    description:
      "Wikipedia REST summaries of the stellar-stream articles listed in tools/streams/data/streamWikipedia.constants.ts, keyed by article title — the stream card's blurb and link. Committed so a rebuild needs no network.",
    fetcher: 'tools/streams/buildStellarStreams.ts',
  },
  'galstreams.dir': {
    path: 'data/raw/galstreams',
    kind: 'directory',
    source: 'gitignored',
    description:
      'galstreams (Mateu 2023) at a pinned commit — tracks/track.<kind>.<Name>.<ref>.ecsv (+ .summary.ecsv) per published stream track, and lib/master_log.txt naming each stream\'s preferred ("On") track and width.',
    upstream: 'https://github.com/cmateu/galstreams',
    fetcher: 'tools/fetch/fetchGalstreams.ts',
  },

  // ─── Polyphorm (MCPM rhizome sim exports) ─────────────────────────────

  'polyphorm.dir': {
    path: 'data/raw/polyphorm',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Polyphorm MCPM simulation export cubes converted to polyphy-trace .npy+.json pairs by tools/volumes/extractPolyphormExport.py; `polyphorm_2mrs_d{2,4,8}.npy` feed buildVolumePyramid.ts (`npm run build-2mrs`), the native `polyphorm_2mrs_d1.npy` buildVolumeBricks.ts (`npm run build-2mrs-bricks`).',
  },

  // ─── MCPM workbench (promoted dev-tool exports) ───────────────────────

  'mcpm-workbench.dir': {
    path: 'data/raw/mcpm-workbench',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Browser-downloaded polyphy-trace .npy+.json pairs exported from the MCPM workbench dev tool. The operator drops a pair here; tools/volumes/promoteWorkbenchExport.ts promotes one to public/data/scalar-field/v3/mcpm-workbench.scfd.',
  },
  'mcpm-workbench.promoted': {
    path: 'data/seeds/mcpm_workbench_promoted.json',
    kind: 'file',
    source: 'committed',
    description:
      "Committed pointer copy of the promoted export's polyphy-trace sidecar (mirrors famous.curated) — records exactly which workbench run/params produced the live mcpm-workbench.scfd cube.",
  },

  // ─── Milliquas (AGN/quasar compilation) ───────────────────────────────

  'milliquas.txt': {
    path: 'data/raw/milliquas/milliquas.txt',
    kind: 'file',
    source: 'gitignored',
    description: 'Milliquas v8 fixed-width catalog of optically-bright AGN.',
    fetcher: 'tools/fetch/fetchMilliquas.ts',
    upstream: 'https://quasars.org/',
  },
  'milliquas.dir': {
    path: 'data/raw/milliquas',
    kind: 'directory',
    source: 'gitignored',
    description: 'Milliquas raw-data directory — fetcher output target.',
  },

  // ─── DisPerSE filament input caches ───────────────────────────────────

  'filaments.cache-dir': {
    path: 'data/raw/filaments',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Holds `galaxies_<source-combo>.tsv` ASCII-survey inputs to DisPerSE + the .NDnet / .NDskl skeletons it produces.',
    fetcher: 'tools/filaments/buildFilaments.ts',
  },

  // ─── Fonts (MSDF label atlas sources) ─────────────────────────────────

  'fonts.dir': {
    path: 'data/raw/fonts',
    kind: 'directory',
    source: 'committed',
    description: 'TTF sources for the MSDF label atlas; consumed by build-fonts.',
  },

  // ─── MCXC — Meta-Catalogue of X-ray clusters (Piffaretti+ 2011) ──────

  'mcxc.table': {
    path: 'data/raw/mcxc/mcxc.dat',
    kind: 'file',
    source: 'gitignored',
    description:
      'MCXC Meta-Catalogue X-ray galaxy Clusters — 1743 clusters with RA/Dec, z, L500, M500, R500. Fixed-width ASCII, 323 bytes/row.',
    upstream: 'https://cdsarc.cds.unistra.fr/ftp/J/A+A/534/A109/mcxc.dat',
    fetcher: 'tools/fetch/fetchStructureCatalogs.ts',
    readme: 'mcxc.readme',
  },
  'mcxc.readme': {
    path: 'data/raw/mcxc/ReadMe',
    kind: 'file',
    source: 'gitignored',
    description:
      'VizieR ReadMe for J/A+A/534/A109 — byte-offset spec for mcxc.dat. Downloaded alongside the table.',
    upstream: 'https://cdsarc.cds.unistra.fr/ftp/J/A+A/534/A109/ReadMe',
    fetcher: 'tools/fetch/fetchStructureCatalogs.ts',
  },
  'mcxc.sha256': {
    path: 'data/raw/mcxc/mcxc.dat.sha256',
    kind: 'file',
    source: 'committed',
    description:
      'SHA-256 sidecar for mcxc.dat — committed so the parser can detect truncated or stale downloads.',
    fetcher: 'tools/fetch/fetchStructureCatalogs.ts',
  },

  // ─── MSCC — Main SuperCluster Catalogue (Chow-Martinez+ 2014) ─────────

  'mscc.table': {
    path: 'data/raw/mscc/mscc.dat',
    kind: 'file',
    source: 'gitignored',
    description:
      'MSCC Main SuperCluster Catalogue — 601 superclusters with RA/Dec, z, max separation, member cluster list. Fixed-width ASCII, 324 bytes/row.',
    upstream: 'https://cdsarc.cds.unistra.fr/ftp/J/MNRAS/445/4073/mscc.dat',
    fetcher: 'tools/fetch/fetchStructureCatalogs.ts',
    readme: 'mscc.readme',
  },
  'mscc.readme': {
    path: 'data/raw/mscc/ReadMe',
    kind: 'file',
    source: 'gitignored',
    description:
      'VizieR ReadMe for J/MNRAS/445/4073 — byte-offset spec for mscc.dat. Downloaded alongside the table.',
    upstream: 'https://cdsarc.cds.unistra.fr/ftp/J/MNRAS/445/4073/ReadMe',
    fetcher: 'tools/fetch/fetchStructureCatalogs.ts',
  },
  'mscc.sha256': {
    path: 'data/raw/mscc/mscc.dat.sha256',
    kind: 'file',
    source: 'committed',
    description:
      'SHA-256 sidecar for mscc.dat — committed so the parser can detect truncated or stale downloads.',
    fetcher: 'tools/fetch/fetchStructureCatalogs.ts',
  },

  // ─── DESI DR1 (LSS clustering catalogs) — ultra-deep cone ─────────────

  'desi.bgs': {
    path: 'data/raw/desi/BGS_BRIGHT_NGC_clustering.dat.fits',
    kind: 'file',
    source: 'gitignored',
    description:
      'DESI DR1 (iron) LSS clustering catalog, BGS_BRIGHT tracer, NGC — bright-galaxy sample, z < 0.4.',
    upstream:
      'https://data.desi.lbl.gov/public/dr1/survey/catalogs/dr1/LSS/iron/LSScats/v1.5/BGS_BRIGHT_NGC_clustering.dat.fits',
    fetcher: 'tools/fetch/fetchDesi.ts',
    readme: 'desi.readme',
  },
  'desi.lrg': {
    path: 'data/raw/desi/LRG_NGC_clustering.dat.fits',
    kind: 'file',
    source: 'gitignored',
    description:
      'DESI DR1 (iron) LSS clustering catalog, LRG tracer, NGC — luminous red galaxies, z 0.4-1.0.',
    upstream:
      'https://data.desi.lbl.gov/public/dr1/survey/catalogs/dr1/LSS/iron/LSScats/v1.5/LRG_NGC_clustering.dat.fits',
    fetcher: 'tools/fetch/fetchDesi.ts',
    readme: 'desi.readme',
  },
  'desi.elg': {
    path: 'data/raw/desi/ELG_LOPnotqso_NGC_clustering.dat.fits',
    kind: 'file',
    source: 'gitignored',
    description:
      'DESI DR1 (iron) LSS clustering catalog, ELG_LOPnotqso tracer, NGC — emission-line galaxies (QSO targets excluded), z 0.6-1.6.',
    upstream:
      'https://data.desi.lbl.gov/public/dr1/survey/catalogs/dr1/LSS/iron/LSScats/v1.5/ELG_LOPnotqso_NGC_clustering.dat.fits',
    fetcher: 'tools/fetch/fetchDesi.ts',
    readme: 'desi.readme',
  },
  'desi.qso': {
    path: 'data/raw/desi/QSO_NGC_clustering.dat.fits',
    kind: 'file',
    source: 'gitignored',
    description: 'DESI DR1 (iron) LSS clustering catalog, QSO tracer, NGC — quasars, z 0.4-3.5.',
    upstream:
      'https://data.desi.lbl.gov/public/dr1/survey/catalogs/dr1/LSS/iron/LSScats/v1.5/QSO_NGC_clustering.dat.fits',
    fetcher: 'tools/fetch/fetchDesi.ts',
    readme: 'desi.readme',
  },
  'desi.readme': {
    path: 'data/raw/desi/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the DESI DR1 LSS clustering catalogs — upstream URL, licence, row counts, byte layout, columns skymap consumes.',
  },
  'desi.sha256': {
    path: 'data/raw/desi/desi_dr1_lss.sha256',
    kind: 'file',
    source: 'committed',
    description:
      'Combined SHA-256 sidecar for the four DESI .fits files (one `<hex>  <filename>` line each) — committed so the parser can detect truncated or stale downloads.',
    fetcher: 'tools/fetch/fetchDesi.ts',
  },

  // ─── Gaia DR3 star bin (G<14 main + GCNS + Hipparcos-2 bright patch) ──

  'gaia.dir': {
    path: 'data/raw/gaia',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Gaia DR3 raw-data directory. Holds the paged main-catalog CSVs `gaia_page_<NNNN>.csv` (one file per contiguous random_index slice; consumers join(rawDataPath(...), pageFileName(i))) plus the GCNS + Hipparcos artifacts.',
    upstream: 'https://gea.esac.esa.int/tap-server/tap/sync',
    fetcher: 'tools/fetch/fetchGaia.ts',
  },
  'gaia.gcns': {
    path: 'data/raw/gaia/gcns_main.csv',
    kind: 'file',
    source: 'gitignored',
    description:
      'Gaia Catalogue of Nearby Stars (100 pc supplement) — external.gaiaedr3_gcns_main_1, 331,312 rows. Single TAP-sync CSV, ORDER BY source_id for a stable sha256.',
    upstream: 'https://gea.esac.esa.int/tap-server/tap/sync',
    fetcher: 'tools/fetch/fetchGaia.ts',
  },
  'gaia.hipparcos': {
    path: 'data/raw/gaia/hip2.dat',
    kind: 'file',
    source: 'gitignored',
    description:
      'Hipparcos-2 astrometric catalogue (van Leeuwen 2007, VizieR I/311) — 117,955 fixed-width records, the bright-star patch above the Gaia saturation limit. CDS serves it only gzipped (hip2.dat.gz); the fetcher decompresses to this path.',
    upstream: 'https://cdsarc.cds.unistra.fr/ftp/I/311/hip2.dat.gz',
    fetcher: 'tools/fetch/fetchGaia.ts',
    readme: 'gaia.hipparcos-readme',
  },
  'gaia.hipparcos-readme': {
    path: 'data/raw/gaia/ReadMe',
    kind: 'file',
    source: 'gitignored',
    description:
      'VizieR ReadMe for I/311 — byte-offset spec for hip2.dat. Downloaded alongside the table per the "ReadMes live next to the file they describe" convention.',
    upstream: 'https://cdsarc.cds.unistra.fr/ftp/I/311/ReadMe',
    fetcher: 'tools/fetch/fetchGaia.ts',
  },
  'gaia.hip-xmatch': {
    path: 'data/raw/gaia/hip2_best_neighbour.csv',
    kind: 'file',
    source: 'gitignored',
    description:
      'Hipparcos↔Gaia cross-match — gaiadr3.hipparcos2_best_neighbour, 99,525 rows (source_id ↔ HIP number). Single TAP-sync CSV, ORDER BY source_id; the dedup key for the Hipparcos bright patch.',
    upstream: 'https://gea.esac.esa.int/tap-server/tap/sync',
    fetcher: 'tools/fetch/fetchGaia.ts',
  },
  'gaia.readme': {
    path: 'data/raw/gaia/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Gaia DR3 star bin — upstream services + tables, SELECT column lists, the G<14 cut + row counts, the paging scheme, and the fetch command.',
  },
  'gaia.sha256': {
    path: 'data/raw/gaia/gaia.sha256',
    kind: 'file',
    source: 'committed',
    description:
      'Combined SHA-256 sidecar for the two stable single-file Gaia artifacts (`gcns_main.csv`, `hip2.dat`), one `<hex>  <filename>` line each — committed so the fetcher can detect truncated or stale downloads. The paged CSVs get a fetch-completion row-count check instead.',
    fetcher: 'tools/fetch/fetchGaia.ts',
  },

  // ─── Planet-body textures (SSS CC-BY + NASA BMNG + USGS moons) ────────
  //
  // Raw source images for the true-scale foreground bodies. The fetcher
  // pulls each body's highest usable native tier (8k SSS JPGs, the 4k
  // Venus atmosphere cap, the 2k featureless ice giants, the BMNG Earth
  // equirect, the USGS Galilean-moon GeoTIFFs); `build-textures` then
  // downsamples per `BODY_TEXTURE_REGISTRY[id].kinds[kind]` — never upscaling.
  // All raw sources are gitignored build inputs (like the catalog .dat
  // files); the combined `.sha256` sidecar + provenance README are the
  // committed record (covered by the `!/data/raw/**/*.sha256` +
  // `!/data/raw/**/README.md` globs).

  'textures.sssMercury8k': {
    path: 'data/raw/textures/8k_mercury.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'Solar System Scope Mercury albedo map, 8k JPG (CC BY 4.0). Downsampled to the small/medium/large tiers.',
    upstream: 'https://www.solarsystemscope.com/textures/download/8k_mercury.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.sssVenus4k': {
    path: 'data/raw/textures/4k_venus_atmosphere.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'Solar System Scope Venus cloud-top atmosphere, 4k JPG (CC BY 4.0). Caps at 4k — the 8k SSS variant is the radar surface (wrong appearance).',
    upstream: 'https://www.solarsystemscope.com/textures/download/4k_venus_atmosphere.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.sssMars8k': {
    path: 'data/raw/textures/8k_mars.jpg',
    kind: 'file',
    source: 'gitignored',
    description: 'Solar System Scope Mars albedo map, 8k JPG (CC BY 4.0).',
    upstream: 'https://www.solarsystemscope.com/textures/download/8k_mars.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.sssJupiter4k': {
    path: 'data/raw/textures/4k_jupiter.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'Solar System Scope Jupiter cloud bands, 4096x2048 JPG (CC BY 4.0). Named 4k locally though the upstream filename says 8k — the delivered image is 4096x2048, not 8192x4096.',
    upstream: 'https://www.solarsystemscope.com/textures/download/8k_jupiter.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.sssSaturn4k': {
    path: 'data/raw/textures/4k_saturn.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'Solar System Scope Saturn cloud bands, 4096x2048 JPG (CC BY 4.0). Named 4k locally though the upstream filename says 8k — the delivered image is 4096x2048, not 8192x4096.',
    upstream: 'https://www.solarsystemscope.com/textures/download/8k_saturn.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.sssRing': {
    path: 'data/raw/textures/8k_saturn_ring_alpha.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'Solar System Scope Saturn ring radial alpha strip, 8k RGBA PNG (CC BY 4.0). Real alpha; sampled by radius, shipped as an Nx1 texture_2d.',
    upstream: 'https://www.solarsystemscope.com/textures/download/8k_saturn_ring_alpha.png',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.sssUranus2k': {
    path: 'data/raw/textures/2k_uranus.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'Solar System Scope Uranus, 2k JPG (CC BY 4.0). Near-featureless source — 2k only, never upscaled.',
    upstream: 'https://www.solarsystemscope.com/textures/download/2k_uranus.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.sssNeptune2k': {
    path: 'data/raw/textures/2k_neptune.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'Solar System Scope Neptune, 2k JPG (CC BY 4.0). Near-featureless source — 2k only, never upscaled.',
    upstream: 'https://www.solarsystemscope.com/textures/download/2k_neptune.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.sssMoon8k': {
    path: 'data/raw/textures/8k_moon.jpg',
    kind: 'file',
    source: 'gitignored',
    description: 'Solar System Scope Moon albedo map, 8k JPG (CC BY 4.0).',
    upstream: 'https://www.solarsystemscope.com/textures/download/8k_moon.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },

  // ─── BMNG Earth imagery — one vintage, two publications ───────────────
  //
  // Every path/URL below takes its month from `BMNG_VINTAGE`: the whole-globe
  // equirect and the eight quadrants have to be the SAME month, since the
  // tile layer falls back to the base outside the baked window (see
  // `BMNG_VINTAGE` for why).

  'textures.nasaBmngMonth01': bmngMonthRow(0),
  'textures.nasaBmngMonth02': bmngMonthRow(1),
  'textures.nasaBmngMonth03': bmngMonthRow(2),
  'textures.nasaBmngMonth04': bmngMonthRow(3),
  'textures.nasaBmngMonth05': bmngMonthRow(4),
  'textures.nasaBmngMonth06': bmngMonthRow(5),
  'textures.nasaBmngMonth07': bmngMonthRow(6),
  'textures.nasaBmngMonth08': bmngMonthRow(7),
  'textures.nasaBmngMonth09': bmngMonthRow(8),
  'textures.nasaBmngMonth10': bmngMonthRow(9),
  'textures.nasaBmngMonth11': bmngMonthRow(10),
  'textures.nasaBmngMonth12': bmngMonthRow(11),
  'textures.nasaBmngDev': {
    path: `data/raw/textures/world.topo.bathy.${BMNG_VINTAGE.stamp}.3x5400x2700.jpg`,
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA Blue Marble Next Generation, 5400x2700 sibling of the full BMNG Earth equirect (NASA media guidelines). The --dev quick-fetch subset source.',
    upstream: `${BMNG_VINTAGE.baseUrl}world.topo.bathy.${BMNG_VINTAGE.stamp}.3x5400x2700.jpg`,
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },

  // The eight 21600x21600 quadrants composite to 86400x43200, about 464 m/texel
  // and four ladder levels deeper than the equirect (z7 against z5). Only
  // `build-surface-tiles` reads their pixels; they ride the same `fetch-textures`
  // pull as everything else so the 421 MB is obtainable by command, not by hand.
  // `BMNG_QUADRANT_KEYS` is the one enumeration of the set.

  'textures.nasaBmngQuadrantA1': {
    path: `data/raw/textures/world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.A1.jpg`,
    kind: 'file',
    source: 'gitignored',
    description: `BMNG ${BMNG_VINTAGE.label} topo+bathymetry quadrant A1 — lon -180..-90, lat 0..90 (NASA media guidelines, credit NASA Earth Observatory).`,
    upstream: `${BMNG_VINTAGE.baseUrl}world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.A1.jpg`,
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaBmngQuadrantA2': {
    path: `data/raw/textures/world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.A2.jpg`,
    kind: 'file',
    source: 'gitignored',
    description: `BMNG ${BMNG_VINTAGE.label} topo+bathymetry quadrant A2 — lon -180..-90, lat -90..0 (NASA media guidelines, credit NASA Earth Observatory).`,
    upstream: `${BMNG_VINTAGE.baseUrl}world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.A2.jpg`,
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaBmngQuadrantB1': {
    path: `data/raw/textures/world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.B1.jpg`,
    kind: 'file',
    source: 'gitignored',
    description: `BMNG ${BMNG_VINTAGE.label} topo+bathymetry quadrant B1 — lon -90..0, lat 0..90 (NASA media guidelines, credit NASA Earth Observatory).`,
    upstream: `${BMNG_VINTAGE.baseUrl}world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.B1.jpg`,
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaBmngQuadrantB2': {
    path: `data/raw/textures/world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.B2.jpg`,
    kind: 'file',
    source: 'gitignored',
    description: `BMNG ${BMNG_VINTAGE.label} topo+bathymetry quadrant B2 — lon -90..0, lat -90..0 (NASA media guidelines, credit NASA Earth Observatory).`,
    upstream: `${BMNG_VINTAGE.baseUrl}world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.B2.jpg`,
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaBmngQuadrantC1': {
    path: `data/raw/textures/world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.C1.jpg`,
    kind: 'file',
    source: 'gitignored',
    description: `BMNG ${BMNG_VINTAGE.label} topo+bathymetry quadrant C1 — lon 0..90, lat 0..90 (NASA media guidelines, credit NASA Earth Observatory).`,
    upstream: `${BMNG_VINTAGE.baseUrl}world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.C1.jpg`,
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaBmngQuadrantC2': {
    path: `data/raw/textures/world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.C2.jpg`,
    kind: 'file',
    source: 'gitignored',
    description: `BMNG ${BMNG_VINTAGE.label} topo+bathymetry quadrant C2 — lon 0..90, lat -90..0 (NASA media guidelines, credit NASA Earth Observatory).`,
    upstream: `${BMNG_VINTAGE.baseUrl}world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.C2.jpg`,
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaBmngQuadrantD1': {
    path: `data/raw/textures/world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.D1.jpg`,
    kind: 'file',
    source: 'gitignored',
    description: `BMNG ${BMNG_VINTAGE.label} topo+bathymetry quadrant D1 — lon 90..180, lat 0..90 (NASA media guidelines, credit NASA Earth Observatory).`,
    upstream: `${BMNG_VINTAGE.baseUrl}world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.D1.jpg`,
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaBmngQuadrantD2': {
    path: `data/raw/textures/world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.D2.jpg`,
    kind: 'file',
    source: 'gitignored',
    description: `BMNG ${BMNG_VINTAGE.label} topo+bathymetry quadrant D2 — lon 90..180, lat -90..0 (NASA media guidelines, credit NASA Earth Observatory).`,
    upstream: `${BMNG_VINTAGE.baseUrl}world.topo.bathy.${BMNG_VINTAGE.stamp}.3x21600x21600.D2.jpg`,
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },

  // Black Marble 2016 at 500 m: eight 21600x21600 night-lights quadrants, same
  // A-D / 1-2 layout as the BMNG set. Only `build-surface-tiles` (night product)
  // reads their pixels; `BLACK_MARBLE_QUADRANT_KEYS` is the one enumeration.

  'textures.blackMarbleQuadrantA1': {
    path: 'data/raw/textures/BlackMarble_2016_A1.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA Black Marble 2016 night lights, quadrant A1 - lon -180..-90, lat 0..90, 21600x21600 JPG, 500 m (credit NASA Earth Observatory / NASA Goddard Space Flight Center, Suomi NPP VIIRS).',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_A1.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.blackMarbleQuadrantA2': {
    path: 'data/raw/textures/BlackMarble_2016_A2.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA Black Marble 2016 night lights, quadrant A2 - lon -180..-90, lat -90..0, 21600x21600 JPG, 500 m (credit NASA Earth Observatory / NASA Goddard Space Flight Center, Suomi NPP VIIRS).',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_A2.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.blackMarbleQuadrantB1': {
    path: 'data/raw/textures/BlackMarble_2016_B1.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA Black Marble 2016 night lights, quadrant B1 - lon -90..0, lat 0..90, 21600x21600 JPG, 500 m (credit NASA Earth Observatory / NASA Goddard Space Flight Center, Suomi NPP VIIRS).',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_B1.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.blackMarbleQuadrantB2': {
    path: 'data/raw/textures/BlackMarble_2016_B2.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA Black Marble 2016 night lights, quadrant B2 - lon -90..0, lat -90..0, 21600x21600 JPG, 500 m (credit NASA Earth Observatory / NASA Goddard Space Flight Center, Suomi NPP VIIRS).',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_B2.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.blackMarbleQuadrantC1': {
    path: 'data/raw/textures/BlackMarble_2016_C1.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA Black Marble 2016 night lights, quadrant C1 - lon 0..90, lat 0..90, 21600x21600 JPG, 500 m (credit NASA Earth Observatory / NASA Goddard Space Flight Center, Suomi NPP VIIRS).',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_C1.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.blackMarbleQuadrantC2': {
    path: 'data/raw/textures/BlackMarble_2016_C2.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA Black Marble 2016 night lights, quadrant C2 - lon 0..90, lat -90..0, 21600x21600 JPG, 500 m (credit NASA Earth Observatory / NASA Goddard Space Flight Center, Suomi NPP VIIRS).',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_C2.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.blackMarbleQuadrantD1': {
    path: 'data/raw/textures/BlackMarble_2016_D1.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA Black Marble 2016 night lights, quadrant D1 - lon 90..180, lat 0..90, 21600x21600 JPG, 500 m (credit NASA Earth Observatory / NASA Goddard Space Flight Center, Suomi NPP VIIRS).',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_D1.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.blackMarbleQuadrantD2': {
    path: 'data/raw/textures/BlackMarble_2016_D2.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA Black Marble 2016 night lights, quadrant D2 - lon 90..180, lat -90..0, 21600x21600 JPG, 500 m (credit NASA Earth Observatory / NASA Goddard Space Flight Center, Suomi NPP VIIRS).',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_D2.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },

  'textures.earthWaterMask': {
    path: 'data/raw/textures/world.watermask.21600x10800.png',
    kind: 'file',
    source: 'gitignored',
    description:
      "NASA Blue Marble Next Generation land/water mask, equirect PNG (land=255, water=0), subsampled to 21600x10800 (NASA media guidelines, credit NASA Earth Observatory). Feeds Earth's material map. Verified live 2026-07-19 (4.3 MB, original NEO file preserved by the Internet Archive; NASA retired the NEO bluemarble archive and the relocated BMNG collection dropped the mask files).",
    upstream:
      'https://web.archive.org/web/20240509231512if_/https://neo.gsfc.nasa.gov/archive/bluemarble/bmng/landmask/world.watermask.21600x10800.png',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.earthNight': {
    path: 'data/raw/textures/BlackMarble_2016_3km.jpg',
    kind: 'file',
    source: 'gitignored',
    description:
      "NASA Black Marble 2016 night lights, 13500x6750 equirect JPG (NASA media guidelines, credit NASA Earth Observatory / NASA's Goddard Space Flight Center, Suomi NPP VIIRS). Earth night-lights source — full pull only, no dev variant. Verified live 2026-07-19 (8,106,233 bytes, image/jpeg).",
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.earthElevation': {
    path: 'data/raw/textures/gebco_08_rev_elev_21600x10800.png',
    kind: 'file',
    source: 'gitignored',
    description:
      "NASA Visible Earth 'Topography' GEBCO_08-derived grayscale relief (land elevation + bathymetry shading), 21600x10800 equirect PNG (NASA media guidelines, credit NASA Earth Observatory, imagery by Jesse Allen using GEBCO_08 grid data). Build-only bake input for Earth's normal map — never shipped as a runtime texture. Verified live 2026-07-19 (18,414,843 bytes, image/png).",
    upstream:
      'https://eoimages.gsfc.nasa.gov/images/imagerecords/73000/73934/gebco_08_rev_elev_21600x10800.png',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.moonElevation': {
    path: 'data/raw/textures/ldem_16_uint.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      "NASA SVS CGI Moon Kit LOLA elevation, 5760x2880 16-bit uint (half-metres, ref sphere 1737.4 km), centered 0 degrees longitude to match the SSS albedo; build-only bake input for the Moon's normal map, never shipped as a runtime texture; ~31.7 MB.",
    upstream: 'https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_16_uint.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.gaskellMimasShape': {
    path: 'data/raw/textures/mimas_quad512q.tab',
    kind: 'file',
    source: 'gitignored',
    description:
      "Gaskell Mimas shape model (PDS SBN, CO-SA-ISSNA-5-MIMASSHAPE-V2.0, no licence stated in its readme): ASCII, line 1 = Q (512), then 6*(Q+1)^2 lines of body-fixed x y z in km (+z north, east lon = atan2(y, x)), radius 187.6-210.8 km; build-only bake input for Mimas's normal map. Its frame uses prime-meridian W0 = 337.46 deg vs the texture's 333.46, so texture lon L reads shape lon L + 4 (measured by cross-correlation); ~60 MB.",
    upstream:
      'https://sbnarchive.psi.edu/pds4/non_mission/gaskell.mimas.shape-model/data/mimas_quad512q.tab',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.gaskellTethysShape': {
    path: 'data/raw/textures/tethys_quad512q.tab',
    kind: 'file',
    source: 'gitignored',
    description:
      "Gaskell Tethys shape model (PDS SBN, no licence stated in its readme): ASCII, line 1 = Q (512), then 6*(Q+1)^2 lines of body-fixed x y z in km (+z north, east lon = atan2(y, x)), radius 519.2-541.6 km; build-only bake input for Tethys's normal map. Texture lon L reads shape lon L - 0.1 (measured by cross-correlation against PIA18439; the prime-meridian constants would predict +1.5). ~60 MB.",
    upstream:
      'https://sbnarchive.psi.edu/pds4/non_mission/gaskell.tethys.shape-model/data/tethys_quad512q.tab',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.gaskellDioneShape': {
    path: 'data/raw/textures/dione_quad512q.tab',
    kind: 'file',
    source: 'gitignored',
    description:
      "Gaskell Dione shape model (PDS SBN, no licence stated in its readme): ASCII, line 1 = Q (512), then 6*(Q+1)^2 lines of body-fixed x y z in km (+z north, east lon = atan2(y, x)), radius 554.2-566.1 km; build-only bake input for Dione's normal map. Texture lon L reads shape lon L - 0.6 (measured by cross-correlation; agrees with the prime-meridian constants). ~60 MB.",
    upstream:
      'https://sbnarchive.psi.edu/pds4/non_mission/gaskell.dione.shape-model/data/dione_quad512q.tab',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.earthClouds': {
    path: 'data/raw/textures/cloud_combined_8192.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      "NASA Visible Earth Blue Marble cloud composite, 8192x4096 equirect TIFF, white-cloud-on-black with no alpha (NASA media guidelines, credit NASA Goddard Space Flight Center, Reto Stockli). Feeds Earth's cloud shell — build derives alpha from luminance. Full pull only, no dev variant. Verified live 2026-07-19 (35,870,468 bytes, image/tiff).",
    upstream:
      'https://eoimages.gsfc.nasa.gov/images/imagerecords/57000/57747/cloud_combined_8192.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.usgsIo': {
    path: 'data/raw/textures/Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Astrogeology Io global colour mosaic (Galileo SSI + Voyager), 11445x5723 RGB GeoTIFF (public domain per its USGS record, credit NASA/USGS).',
    upstream:
      'https://planetarymaps.usgs.gov/mosaic/Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.usgsEuropa': {
    path: 'data/raw/textures/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Astrogeology Europa global mosaic (Voyager + Galileo SSI), 19631x9816 grayscale GeoTIFF (no constraint stated in its USGS record, credit NASA/USGS). Grayscale — build-tinted.',
    upstream:
      'https://planetarymaps.usgs.gov/mosaic/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.usgsGanymede': {
    path: 'data/raw/textures/Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Astrogeology Ganymede global colour mosaic (Voyager + Galileo SSI), 11520x5760 RGB GeoTIFF (public domain per its USGS record, credit NASA/USGS).',
    upstream:
      'https://planetarymaps.usgs.gov/mosaic/Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.usgsCallisto': {
    path: 'data/raw/textures/Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Astrogeology Callisto global mosaic (Voyager + Galileo SSI), 15138x7569 grayscale GeoTIFF (public domain per its USGS record, credit NASA/USGS). Grayscale — build-tinted.',
    upstream:
      'https://planetarymaps.usgs.gov/mosaic/Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.usgsPluto': {
    path: 'data/raw/textures/Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Astrogeology Pluto global mosaic (New Horizons LORRI+MVIC), 300 m/px, 8-bit stretched from the original 32-bit data, equirectangular GeoTIFF (its USGS record: please cite authors; credit NASA/JHUAPL/SwRI/Lunar and Planetary Institute, publisher USGS Astrogeology Science Center, 2017 — see ATTRIBUTIONS.md). Only the encounter hemisphere is well-resolved; ~296 MB.',
    upstream:
      'https://planetarymaps.usgs.gov/mosaic/Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.usgsCharon': {
    path: 'data/raw/textures/Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Astrogeology Charon global mosaic (New Horizons LORRI+MVIC), 300 m/px, 8-bit stretched from the original 32-bit data, equirectangular GeoTIFF (its USGS record: please cite authors; credit NASA/JHUAPL/SwRI/Lunar and Planetary Institute, publisher USGS Astrogeology Science Center, 2017 — see ATTRIBUTIONS.md). Only the encounter hemisphere is well-resolved; ~77 MB.',
    upstream:
      'https://planetarymaps.usgs.gov/mosaic/Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.schenkEnceladusDem': {
    path: 'data/raw/textures/Enceladus_Cassini_DEM_global_200m_schenk2024.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      "Schenk & McKinnon 2024 Enceladus Cassini global DEM, 200 m/px, 8049x4025 single-band Float32 GeoTIFF, heights in km, nodata ~ -3.4e38 (0.04% of cells), equirect with longitude 0 at the LEFT edge (PDS release 2024-08-12, use constraint: cite authors, doi:10.1016/j.icarus.2023.115827); build-only bake input for Enceladus's normal map. Its content sits 0.35 deg east of the mosaic texture, so texture lon L reads DEM lon L + 0.35 (measured by cross-correlation); ~124 MB.",
    upstream:
      'https://asc-astropedia.s3.us-west-2.amazonaws.com/Enceladus/Cassini/Enceladus_Cassini_DEM_global_200m_schenk2024.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.usgsEnceladus': {
    path: 'data/raw/textures/Enceladus_Cassini_mosaic_global_110m.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Astrogeology Enceladus Cassini global mosaic, 110 m/px, 14401x7201, single-band 8-bit GeoTIFF (public domain per its USGS record, which asks to cite authors; credit NASA/JPL/Space Science Institute, publisher USGS Astrogeology). Grayscale relief mosaic — build-tinted and lifted; ~104 MB.',
    upstream: 'https://planetarymaps.usgs.gov/mosaic/Enceladus_Cassini_mosaic_global_110m.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.usgsTriton': {
    path: 'data/raw/textures/Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Astrogeology Triton Voyager 2 global colour mosaic with global fill, 600 m/px, 14138x7069, 8-bit RGB equirectangular GeoTIFF (Paul Schenk 2014, PIA18668, Lunar and Planetary Institute; NASA/JPL Voyager 2; publisher USGS Astrogeology — see ATTRIBUTIONS.md). The northern ~39% was in polar night and is pure black, painted with the mean colour at build time; ~300 MB.',
    upstream: 'https://planetarymaps.usgs.gov/mosaic/Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  // ─── Uranian satellites — Schenk 2020 ISIS3 cubes (manual browser download) ──
  'textures.schenkMirandaMosaic': {
    path: 'data/raw/textures/schenk-uranian-satellites/mumap-cyl-180180.cub',
    kind: 'file',
    source: 'gitignored',
    description:
      'Schenk 2020 Miranda mosaic, 6294x3147, 240 m/px (Voyager 2): ISIS3 tiled cube, SimpleCylindrical, Float32 I/F-like values, Voyager 2 only (about half the sphere is NULL); scaled to the geometric albedo, nodata filled with the albedo; ~82 MB. Cite P. Schenk, USRA Houston Repository hdl:20.500.11753/1687 and Schenk & Moore 2020 (Phil. Trans. R. Soc. A 378, 20200102); no licence stated, the author asks to be contacted for guidance. Browser download only.',
    upstream: 'https://repository.hou.usra.edu/handle/20.500.11753/1687',
    manualDownload: true,
    readme: 'textures.readme',
  },
  'textures.schenkArielMosaic': {
    path: 'data/raw/textures/schenk-uranian-satellites/aumap-cyl-180180.cub',
    kind: 'file',
    source: 'gitignored',
    description:
      'Schenk 2020 Ariel mosaic, 3652x1826: ISIS3 tiled cube, SimpleCylindrical, Float32 I/F-like values, Voyager 2 only (about half the sphere is NULL); scaled to the geometric albedo, nodata filled with the albedo; ~27 MB. Cite P. Schenk, USRA Houston Repository hdl:20.500.11753/1687 and Schenk & Moore 2020 (Phil. Trans. R. Soc. A 378, 20200102); no licence stated, the author asks to be contacted for guidance. Browser download only.',
    upstream: 'https://repository.hou.usra.edu/handle/20.500.11753/1687',
    manualDownload: true,
    readme: 'textures.readme',
  },
  'textures.schenkUmbrielMosaic': {
    path: 'data/raw/textures/schenk-uranian-satellites/uumap-cyl-180180.cub',
    kind: 'file',
    source: 'gitignored',
    description:
      'Schenk 2020 Umbriel mosaic, 919x460: ISIS3 tiled cube, SimpleCylindrical, Float32 I/F-like values, Voyager 2 only (about half the sphere is NULL); scaled to the geometric albedo, nodata filled with the albedo; ~2 MB. Cite P. Schenk, USRA Houston Repository hdl:20.500.11753/1687 and Schenk & Moore 2020 (Phil. Trans. R. Soc. A 378, 20200102); no licence stated, the author asks to be contacted for guidance. Browser download only.',
    upstream: 'https://repository.hou.usra.edu/handle/20.500.11753/1687',
    manualDownload: true,
    readme: 'textures.readme',
  },
  'textures.schenkTitaniaMosaic': {
    path: 'data/raw/textures/schenk-uranian-satellites/tumap-cyl-180180.cub',
    kind: 'file',
    source: 'gitignored',
    description:
      'Schenk 2020 Titania mosaic, 1722x861: ISIS3 tiled cube, SimpleCylindrical, Float32 I/F-like values, Voyager 2 only (about half the sphere is NULL); scaled to the geometric albedo, nodata filled with the albedo; ~6 MB. Cite P. Schenk, USRA Houston Repository hdl:20.500.11753/1687 and Schenk & Moore 2020 (Phil. Trans. R. Soc. A 378, 20200102); no licence stated, the author asks to be contacted for guidance. Browser download only.',
    upstream: 'https://repository.hou.usra.edu/handle/20.500.11753/1687',
    manualDownload: true,
    readme: 'textures.readme',
  },
  'textures.schenkOberonMosaic': {
    path: 'data/raw/textures/schenk-uranian-satellites/oumap-cyl-180180.cub',
    kind: 'file',
    source: 'gitignored',
    description:
      'Schenk 2020 Oberon mosaic, 957x479: ISIS3 tiled cube, SimpleCylindrical, Float32 I/F-like values, Voyager 2 only (about half the sphere is NULL); scaled to the geometric albedo, nodata filled with the albedo; ~2 MB. Cite P. Schenk, USRA Houston Repository hdl:20.500.11753/1687 and Schenk & Moore 2020 (Phil. Trans. R. Soc. A 378, 20200102); no licence stated, the author asks to be contacted for guidance. Browser download only.',
    upstream: 'https://repository.hou.usra.edu/handle/20.500.11753/1687',
    manualDownload: true,
    readme: 'textures.readme',
  },
  'textures.schenkMirandaDem': {
    path: 'data/raw/textures/schenk-uranian-satellites/mudem-ZT-cyl.cub',
    kind: 'file',
    source: 'gitignored',
    description:
      'Schenk 2020 Miranda merged photoclinometric+stereo DEM, 6294x3147, left edge at lon 0: ISIS3 tiled cube, SimpleCylindrical, Float32 km relative to the triaxial ellipsoid; build-only bake input for the normal map; ~82 MB. Cite P. Schenk, USRA Houston Repository hdl:20.500.11753/1687 and Schenk & Moore 2020 (Phil. Trans. R. Soc. A 378, 20200102); no licence stated, the author asks to be contacted for guidance. Browser download only.',
    upstream: 'https://repository.hou.usra.edu/handle/20.500.11753/1687',
    manualDownload: true,
    readme: 'textures.readme',
  },
  'textures.schenkTritonDem': {
    path: 'data/raw/textures/schenk-neptunian-satellites/tndem-Thr-cyl_TA_Tds91.cub',
    kind: 'file',
    source: 'gitignored',
    description:
      'Schenk 2021 Triton shape-from-shading topographic map, 6493x2636, 600 m/px, a REGIONAL map (lon -70..95, lat -21..46; half the pixels are NULL): ISIS3 tiled cube, SimpleCylindrical, Float32 km; build-only bake input for the normal map; ~70 MB. Cite Schenk et al. (2021), Remote Sensing 13, 3476; no licence stated. Browser download only (the USRA repository sits behind a browser check).',
    upstream: 'https://repository.hou.usra.edu/items/97fc385d-8a66-4120-b3b7-f35562877a94',
    manualDownload: true,
    readme: 'textures.readme',
  },
  'textures.schenkArielDem': {
    path: 'data/raw/textures/schenk-uranian-satellites/audem-ZTL-cyl-180180.cub',
    kind: 'file',
    source: 'gitignored',
    description:
      'Schenk 2020 Ariel DEM (stereo+photoclinometry+digitised limb arcs), 3652x1826: ISIS3 tiled cube, SimpleCylindrical, Float32 km relative to the triaxial ellipsoid; build-only bake input for the normal map; ~27 MB. Cite P. Schenk, USRA Houston Repository hdl:20.500.11753/1687 and Schenk & Moore 2020 (Phil. Trans. R. Soc. A 378, 20200102); no licence stated, the author asks to be contacted for guidance. Browser download only.',
    upstream: 'https://repository.hou.usra.edu/handle/20.500.11753/1687',
    manualDownload: true,
    readme: 'textures.readme',
  },

  // ─── Saturn mid-sized moons — CICLOPS 2014 global colour maps ─────────
  //
  // Paul Schenk's (LPI) photometrically corrected Cassini ISS mosaics, chosen
  // over the USGS Cassini mosaics because those are brightness-normalised relief
  // shading: Iapetus loses its dark leading hemisphere entirely. Colour is
  // enhanced into the UV/IR, so the build keeps luminance only (`monoTint`). The
  // CENTRE column is longitude 180°: each cross-correlates against its USGS
  // counterpart at exactly a half-turn shift, unmirrored (Mimas, whose USGS
  // map is too smooth to correlate, by Herschel's position instead).
  'textures.nasaMimas': {
    path: 'data/raw/textures/PIA18437.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA/JPL-Caltech/SSI/LPI "Color Maps of Mimas - 2014" (PIA18437), 6356x3178, 3-channel 8-bit, equirectangular centred on 180° (NASA media guidelines). Enhanced IR/green/UV colour — build-greyed, tinted and half-turn re-centred; ~61 MB.',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia18/pia18437/PIA18437.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaTethys': {
    path: 'data/raw/textures/PIA18439.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA/JPL-Caltech/SSI/LPI "Color Maps of Tethys - 2014" (PIA18439), 13467x6734, 3-channel 8-bit, equirectangular centred on 180° (NASA media guidelines). Enhanced IR/green/UV colour — build-greyed, tinted and half-turn re-centred; ~272 MB.',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia18/pia18439/PIA18439.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaDione': {
    path: 'data/raw/textures/PIA18434.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA/JPL-Caltech/SSI/LPI "Color Maps of Dione - 2014" (PIA18434), 14134x7067, 3-channel 8-bit, equirectangular centred on 180° (NASA media guidelines). Enhanced IR/green/UV colour — build-greyed, tinted and half-turn re-centred; ~300 MB.',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia18/pia18434/PIA18434.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaRhea': {
    path: 'data/raw/textures/PIA18438.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA/JPL-Caltech/SSI/LPI "Color Maps of Rhea - 2014" (PIA18438), 12015x6008, 3-channel 8-bit, equirectangular centred on 180° (NASA media guidelines). Enhanced IR/green/UV colour — build-greyed, tinted and half-turn re-centred; ~217 MB.',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia18/pia18438/PIA18438.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaIapetus': {
    path: 'data/raw/textures/PIA18436.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA/JPL-Caltech/SSI/LPI "Color Maps of Iapetus - 2014" (PIA18436), 11741x5871, 3-channel 8-bit, equirectangular centred on 180° (NASA media guidelines). Enhanced IR/green/UV colour — build-greyed, tinted and half-turn re-centred; ~207 MB.',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia18/pia18436/PIA18436.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  // ─── Pluto derived colour — chroma source + calibration reference ─────
  //
  // PIA11707 carries NO colour-type label of its own. That it is enhanced
  // rather than natural colour is inferred from its product family (Olkin+
  // 2017, AJ 154 258, of their own three-broadband-filter renderings: "These
  // images are enhanced color (not natural color as perceived by the human
  // eye)" — the paper never mentions PIA11707) and measured directly by the
  // fit against the true-colour reference below. Registered ONLY as a chroma
  // source whose stretch that fitted calibration inverts — never wire
  // PIA11707 into a runtime texture raw.

  'textures.nasaPlutoColor': {
    path: 'data/raw/textures/PIA11707.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA/JHUAPL/SwRI New Horizons MVIC global colour map of Pluto (PIA11707), 5926x2963, 3-channel 8-bit sRGB, equirectangular 0-360 lon / +-90 lat, ~29 MB. NASA calls it only "based on a series of three color filter images obtained by the Ralph/Multispectral Visual Imaging Camera" — NOT natural colour; see the block comment above for how the enhancement is established. Used solely as a chroma source: a fitted calibration against `textures.nasaPlutoTrueColorRef` inverts the stretch before any of this reaches a runtime texture. Verified live 2026-08-17: HTTP 200, image/tiff, content-length 30,681,324 bytes, at the assets.science.nasa.gov "dam" path (the old photojournal.jpl.nasa.gov path now serves HTML, not a TIFF).',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia11/pia11707/PIA11707.tif',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },
  'textures.nasaPlutoTrueColorRef': {
    path: 'data/raw/textures/BIG_P_COLOR_2_TRUE_COLOR1.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA/JHUAPL/SwRI/Alex Parker "True Colors of Pluto" (P_COLOR_2_TRUE_COLOR) — natural-colour New Horizons MVIC disc view, of which NASA says "The processing creates images that would approximate the colors that the human eye would perceive"; single hemisphere, 8000x8000 PNG, ~57 MB. Not a build input: this is the calibration REFERENCE the PIA11707 chroma-inversion fit is derived against and re-checked against, so it rides the full pull like every other raw rather than being curl-ed by hand. Verified live 2026-08-17: HTTP 200, image/png, content-length 57,098,975 bytes — the "Download Original" target on science.nasa.gov/resource/true-colors-of-pluto/. Pin THIS dam path, not the 1980-px `dynamicimage` transform the page embeds: that endpoint resamples, re-encodes and crops by a content-dependent rule, so its bytes are not a stable reference.',
    upstream:
      'https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/b/BIG_P_COLOR_2_TRUE_COLOR1.png',
    fetcher: 'tools/fetch/fetchTextures.ts',
    readme: 'textures.readme',
  },

  'textures.dir': {
    path: 'data/raw/textures',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Planet-texture raw-data directory — fetcher output target; consumers join(rawDataPath(...), <filename>) for dynamically-selected sources.',
    fetcher: 'tools/fetch/fetchTextures.ts',
  },
  'textures.sha256': {
    path: 'data/raw/textures/textures.sha256',
    kind: 'file',
    source: 'committed',
    description:
      'Combined SHA-256 sidecar for the raw texture sources (one `<hex>  <filename>` line each) — committed so the fetcher can detect truncated or stale downloads.',
    fetcher: 'tools/fetch/fetchTextures.ts',
  },
  'textures.readme': {
    path: 'data/raw/textures/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the planet-texture sources — upstream URLs, licences (SSS CC BY 4.0, NASA media guidelines, USGS per record), native dims, fetch date, checksums.',
  },

  // ─── EOX s2cloudless (2025) — deep tile bands over regional patches ───

  'eox.dir': {
    path: 'data/raw/eox',
    kind: 'directory',
    source: 'gitignored',
    description:
      'EOX s2cloudless 2025 WMTS z13 tile harvest, one subdir per registry region (`tools/fetch/eoxRegions.ts`) — holds `<region>/<z>/<row>/<col>.jpg` under the WGS84 TMS grid. CC BY-NC-SA 4.0 upstream, used with written permission from EOX (see README).',
    fetcher: 'tools/fetch/fetchEoxTiles.ts',
    readme: 'eox.readme',
  },
  'eox.readme': {
    path: 'data/raw/eox/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the EOX s2cloudless harvest — upstream URL, tile-index convention, fetch date, licence.',
  },

  // ─── GeoDanmark orthophoto — z19 band over Søndermarken ────────────────

  'geodanmark.dir': {
    path: 'data/raw/geodanmark/soendermarken-z19-jpg',
    kind: 'directory',
    source: 'gitignored',
    description:
      "GeoDanmark orthophoto WMS harvest, z19 only, `19/<x>/<y>.jpg` on skymap's own equirect grid, bbox snapped to the z14 tile grid — pyramided down to z14 at bake time like EOX (see README).",
    readme: 'geodanmark.readme',
  },
  'geodanmark.readme': {
    path: 'data/raw/geodanmark/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the GeoDanmark orthophoto harvest — WMS layer, licence, harvested region, tile grid, BBOX axis-order landmine.',
  },

  // ─── DHM Punktsky — Datafordeler LiDAR point cloud over Søndermarken ──

  'dhm.dir': {
    path: 'data/raw/dhm',
    kind: 'directory',
    source: 'gitignored',
    description:
      'DHM Punktsky LAS tile harvest, one file per DDKN 1 km cell (`punktsky_1km_<n>_<e>.las`) covering the Søndermarken group extent (see README).',
    fetcher: 'tools/fetch/fetchDhm.ts',
    readme: 'dhm.readme',
  },
  'dhm.readme': {
    path: 'data/raw/dhm/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the DHM Punktsky harvest — endpoint, licence, anchor height derivation, tile list, fetch landmines.',
  },

  // ─── Height sources — the surface-tile pyramid's second product ────────

  'etopo.surface30s': {
    path: 'data/raw/etopo/ETOPO_2022_v1_30s_N90W180_surface.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'ETOPO 2022 30 arc-second surface-elevation GeoTIFF, 43200x21600 float32 metres (EGM2008 height), topography and bathymetry in one grid, AREA (cell-centred) registration, NoData -99999, DEFLATE, ~1.59 GB (CC0 1.0 per the NOAA metadata record, NOAA NCEI, DOI 10.25921/fd45-gt74). The global height band bakes from this. Verified live 2026-09-15: HTTP 200, 1,585,813,987 bytes.',
    upstream:
      'https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/30s/30s_surface_elev_gtif/ETOPO_2022_v1_30s_N90W180_surface.tif',
    fetcher: 'tools/fetch/fetchHeightSources.ts',
    readme: 'etopo.readme',
  },
  'etopo.readme': {
    path: 'data/raw/etopo/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for ETOPO 2022 — upstream URL, registration convention, NoData, licence, fetch date.',
  },

  // ─── Mars surface sources — fetched by hand, no fetchers ───────────────
  // Strip-layout upstream files are read through tiled COG copies (README
  // records the gdal_translate line); worktrees reach them via leaf symlinks.

  'mola.dem463': {
    path: 'data/raw/mola/Mars_MGS_MOLA_DEM_mosaic_global_463m_f32_cog.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'MOLA 463 m global DEM, Float32 tiled COG of the Int16 USGS mosaic (sharp cannot read signed 16-bit): 46080x23040 metres above the areoid, NoData -32768, equirectangular on the 3,396,190 m sphere, edge-registered.',
    upstream: 'https://planetarymaps.usgs.gov/mosaic/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif',
    readme: 'mola.readme',
  },
  'mola.readme': {
    path: 'data/raw/mola/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the MOLA DEM — upstream, grid, vertical reference, COG conversion.',
  },
  'viking.mdim21': {
    path: 'data/raw/viking/Mars_Viking_MDIM21_ClrMosaic_global_232m_cog.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'Viking MDIM 2.1 colour mosaic, JPEG COG of the USGS 232 m mosaic: 92160x46080 RGB Byte, NoData 0, equirectangular on the 3,396,190 m sphere, edge-registered.',
    upstream: 'https://planetarymaps.usgs.gov/mosaic/Mars_Viking_MDIM21_ClrMosaic_global_232m.tif',
    readme: 'viking.readme',
  },
  'viking.readme': {
    path: 'data/raw/viking/README.md',
    kind: 'file',
    source: 'committed',
    description: 'Provenance for the Viking MDIM 2.1 mosaic — upstream, grid, COG conversion.',
  },

  // ─── Moon surface sources — fetched by hand, no fetchers ───────────────
  // Same COG + leaf-symlink arrangement as Mars; the strip originals are deleted.

  'lroc.wacGlobal100m': {
    path: 'data/raw/lroc/Lunar_LRO_LROC-WAC_Mosaic_global_100m_June2013_cog.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'LROC WAC global morphologic mosaic, JPEG COG of the USGS 100 m mosaic: 109164x54582 grey Byte, NoData 0, equirectangular on the 1,737,400 m sphere, edge-registered, shot at 55-75 deg incidence, Sun from the east west of lon -90 and from the west elsewhere.',
    upstream:
      'https://planetarymaps.usgs.gov/mosaic/Lunar_LRO_LROC-WAC_Mosaic_global_100m_June2013.tif',
    readme: 'lroc.readme',
  },
  'lroc.readme': {
    path: 'data/raw/lroc/README.md',
    kind: 'file',
    source: 'committed',
    description: 'Provenance for the LROC WAC mosaic — upstream, grid, lighting, COG conversion.',
  },
  'lola.ldem118m': {
    path: 'data/raw/lola/Lunar_LRO_LOLA_Global_LDEM_118m_Mar2014_cog.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'LOLA 118 m global LDEM, Float32 tiled COG of the Int16 half-metre USGS mosaic (unscaled; sharp cannot read signed 16-bit): 92160x46080 metres above the 1,737,400 m sphere, NoData -32768, equirectangular, edge-registered.',
    upstream: 'https://planetarymaps.usgs.gov/mosaic/Lunar_LRO_LOLA_Global_LDEM_118m_Mar2014.tif',
    readme: 'lola.readme',
  },
  'lola.readme': {
    path: 'data/raw/lola/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the LOLA DEM — upstream, grid, vertical reference, COG conversion.',
  },
  'hirise.gale.dtm': {
    path: 'data/raw/hirise/gale/MSL_Gale_DEM_Mosaic_1m_v3_cog.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'MSL Gale merged 1 m DEM, tiled COG: Float32 metres above the areoid, NoData -32767, 137.124-137.681 E, -5.099 to -4.130.',
    upstream: 'https://planetarymaps.usgs.gov/mosaic/Mars/MSL/MSL_Gale_DEM_Mosaic_1m_v3.tif',
    readme: 'hirise.gale.readme',
  },
  'hirise.gale.ortho': {
    path: 'data/raw/hirise/gale/MSL_Gale_HiRISE-LRGB_78quads_sharp_cog.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'HiRISE 78-quad colour basemap of Gale, 0.25 m RGB JPEG COG with a per-dataset mask, 137.327-137.479 E, -4.876 to -4.555.',
    upstream:
      'https://planetarymaps.usgs.gov/mosaic/Mars/MSL/MSL_Gale_HiRISE-LRGB_78quads_sharp_cog.tif',
    readme: 'hirise.gale.readme',
  },
  'hirise.gale.readme': {
    path: 'data/raw/hirise/gale/README.md',
    kind: 'file',
    source: 'committed',
    description: 'Provenance for the Gale DTM and colour ortho.',
  },
  'hirise.gusev.dtm': {
    path: 'data/raw/hirise/gusev/DTEEC_001513_1655_001777_1650_U01.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'HiRISE controlled stereo DTM of the Columbia Hills, 1 m Float32 COG above the areoid, NoData -3.4e38.',
    upstream:
      'https://astrogeo-ard.s3-us-west-2.amazonaws.com/mars/mro/hirise/controlled/dtm/PSP_001513_1655_PSP_001777_1650/DTEEC_001513_1655_001777_1650_U01.tif',
    readme: 'hirise.gusev.readme',
  },
  'hirise.gusev.ortho': {
    path: 'data/raw/hirise/gusev/PSP_001513_1655_RED_A_01_ORTHO.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'HiRISE RED ortho over the Gusev DTM, 0.25 m UInt16 grey COG, NoData 0, same footprint.',
    upstream:
      'https://astrogeo-ard.s3-us-west-2.amazonaws.com/mars/mro/hirise/controlled/dtm/PSP_001513_1655_PSP_001777_1650/PSP_001513_1655_RED_A_01_ORTHO.tif',
    readme: 'hirise.gusev.readme',
  },
  'hirise.gusev.readme': {
    path: 'data/raw/hirise/gusev/README.md',
    kind: 'file',
    source: 'committed',
    description: 'Provenance for the Gusev DTM and RED ortho.',
  },
  'hirise.endeavour.dtm': {
    path: 'data/raw/hirise/meridiani-endeavour/DTEEC_018701_1775_018846_1775_U01.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'HiRISE controlled stereo DTM of the Endeavour crater rim, 1 m Float32 COG above the areoid, NoData -3.4e38.',
    upstream:
      'https://astrogeo-ard.s3-us-west-2.amazonaws.com/mars/mro/hirise/controlled/dtm/ESP_018701_1775_ESP_018846_1775/DTEEC_018701_1775_018846_1775_U01.tif',
    readme: 'hirise.endeavour.readme',
  },
  'hirise.endeavour.ortho': {
    path: 'data/raw/hirise/meridiani-endeavour/ESP_018701_1775_RED_A_01_ORTHO.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'HiRISE RED ortho over the Endeavour DTM, 0.25 m UInt16 grey COG, NoData 0, same footprint.',
    upstream:
      'https://astrogeo-ard.s3-us-west-2.amazonaws.com/mars/mro/hirise/controlled/dtm/ESP_018701_1775_ESP_018846_1775/ESP_018701_1775_RED_A_01_ORTHO.tif',
    readme: 'hirise.endeavour.readme',
  },
  'hirise.endeavour.readme': {
    path: 'data/raw/hirise/meridiani-endeavour/README.md',
    kind: 'file',
    source: 'committed',
    description: 'Provenance for the Endeavour DTM and RED ortho.',
  },
  'hirise.jezero.dtm': {
    path: 'data/raw/hirise/jezero/MSR_hirise_soc_003_DTM_MOLATopography_DeltaGeoid_1m_Eqc_latTs0_lon0_Blend40.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS MSR HiRISE DTM mosaic of Jezero, 1 m Float32 above the areoid, NoData -32767, 77.058-77.381 E, 18.136-18.588 N; extracted from the release zip.',
    upstream: 'https://doi.org/10.5066/P13CPYYU',
    readme: 'hirise.jezero.readme',
  },
  'hirise.jezero.ortho': {
    path: 'data/raw/hirise/jezero/MSR_hirise_soc_003_Orthomosaic_0.25m_Eqc_latTs0_lon0_First_NoBlend.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS MSR HiRISE orthomosaic of Jezero, 0.25 m Byte grey, NoData 0, same footprint as the DTM; extracted from the release zip.',
    upstream: 'https://doi.org/10.5066/P13CPYYU',
    readme: 'hirise.jezero.readme',
  },
  'hirise.jezero.readme': {
    path: 'data/raw/hirise/jezero/README.md',
    kind: 'file',
    source: 'committed',
    description: 'USGS archive README for the Jezero mosaics, plus the files skymap bakes.',
  },

  'skadi.dir': {
    path: 'data/raw/skadi',
    kind: 'directory',
    source: 'gitignored',
    description:
      'skadi 1 arc-second elevation harvest from the AWS `elevation-tiles-prod` open-data bucket, gunzipped to `<N55>/<N55E012>.hgt` — SRTM-format 3601² big-endian int16 metres in GEOGRAPHIC coordinates (unlike the terrarium PNGs in the same bucket, which are WebMercator), -32768 = void. Covers the EOX region boxes (`tools/fetch/eoxRegions.ts`).',
    upstream: 'https://elevation-tiles-prod.s3.amazonaws.com/skadi/',
    fetcher: 'tools/fetch/fetchHeightSources.ts',
    readme: 'skadi.readme',
  },
  'skadi.readme': {
    path: 'data/raw/skadi/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the skadi harvest — bucket path, cell naming, byte layout, void sentinel, licence.',
  },

  'dhmterraen.dir': {
    path: 'data/raw/dhmterraen',
    kind: 'directory',
    source: 'gitignored',
    description:
      'DHM/Terræn 0.4 m DTM raster harvest over Søndermarken, one `DTM_1km_<northingKm>_<eastingKm>.tif` per 1 km DDKN cell — 2500² float32 metres above DVR90 in EPSG:25832, NoData -9999. Distinct from `dhm.dir`, which is the Punktsky POINT CLOUD for the splat bake: different endpoint, different product.',
    upstream: 'https://api.datafordeler.dk/FileDownloads/GetRasterFile',
    fetcher: 'tools/fetch/fetchHeightSources.ts',
    readme: 'dhmterraen.readme',
  },
  'dhmterraen.readme': {
    path: 'data/raw/dhmterraen/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the DHM/Terræn raster harvest — endpoint, tile naming, CRS, licence, key rule, fetch date.',
  },

  // ─── Skråfoto — Dataforsyningen oblique aerial frames over Søndermarken ─

  'skraafoto.dir': {
    path: 'data/raw/skraafoto',
    kind: 'directory',
    source: 'gitignored',
    description:
      "Skråfoto STAC harvest, one subdir per collection (flight vintage) holding `<itemId>.json` verbatim plus a 1920-long-edge `<itemId>.jpg` per frame — the Gaussian-splat trainer's input set (see README).",
    fetcher: 'tools/fetch/fetchSkraafoto.ts',
    readme: 'skraafoto.readme',
  },
  'skraafoto.readme': {
    path: 'data/raw/skraafoto/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the skråfoto harvest — STAC endpoint, collection, keychain credential, licence, downsample recipe, fetch landmines.',
  },

  // ─── Constellations (d3-celestial stick-figure lines) ─────────────────

  'constellations.lines': {
    path: 'data/raw/constellations/constellations.lines.json',
    kind: 'file',
    source: 'committed',
    description:
      'd3-celestial constellation stick-figure lines (GeoJSON FeatureCollection of MultiLineString figures with [ra,dec] vertices). Vendored; resolved to real 3D star positions by the stars-rs constellation build stage.',
    upstream: 'https://github.com/ofrohn/d3-celestial/blob/master/data/constellations.lines.json',
    readme: 'constellations.readme',
  },
  'constellations.readme': {
    path: 'data/raw/constellations/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the vendored d3-celestial line data — upstream URL, pinned commit, BSD-3 license, GeoJSON shape, fetch date, checksum.',
  },
  'constellations.sha256': {
    path: 'data/raw/constellations/constellations.lines.json.sha256',
    kind: 'file',
    source: 'committed',
    description:
      'SHA-256 sidecar for the vendored constellations.lines.json — committed so a drifted or truncated re-fetch is caught.',
  },
  'constellation-overrides.seed': {
    path: 'data/seeds/constellation_overrides.seed.json',
    kind: 'file',
    source: 'committed',
    description:
      'Hand-authored per-vertex overrides (HIP id or explicit position) the stars-rs constellation resolver consults at step 3 when a stick-figure vertex has no famous-seed or population star to anchor to. Extended in response to the build failure that names each unresolvable vertex.',
  },

  // ─── Mesh bodies (source GLBs for the orbiting props) ─────────────────

  'meshes.dir': {
    path: 'data/raw/meshes',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Source downloads and edited .blend scenes for the mesh bodies, one subdirectory per mesh key holding the model plus its provenance README + LICENSE. Gitignored build inputs, same posture as the planet textures; `npm run build-meshes` bakes them to public/data/meshes/*.mesh + PBR PNGs. Per-file entries land with the assets themselves.',
  },
  'meshes.whale': {
    path: 'data/raw/meshes/whale/whale.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'Sketchfab "Livyatan melvillei" by Major (CC BY 4.0) — the whale mesh body, rigged and modelled at real-world scale (12.9 m long axis). Baked as-is; buildMeshes strips the skin. Sketchfab needs a browser session, so there is no fetcher: see the README.',
    upstream: 'https://sketchfab.com/3d-models/livyatan-melvillei-8313bd7fde514b108c9ef469817b62ba',
    readme: 'meshes.whale.readme',
  },
  'meshes.whale.readme': {
    path: 'data/raw/meshes/whale/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the whale model — author, model URL, CC BY 4.0, fetch date, checksum, and the attribution string the credit surface carries.',
  },
  'meshes.petuniasSource': {
    path: 'data/raw/meshes/petunias/petunias.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'Sketchfab "Flowers Petunia White" by Marianne Goudriaan (CC BY 4.0) — the untouched download, registered so the provenance chain is complete. buildMeshes never reads it: 11 materials and 79 LINES primitives go through the Blender pre-bake first.',
    upstream: 'https://sketchfab.com/3d-models/74c653b4413f40ba8ec753004b2deea0',
    readme: 'meshes.petunias.readme',
  },
  'meshes.petuniasBlend': {
    path: 'data/raw/meshes/petunias/petunias.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'petunias.blend — the edited source the pre-bake opens, imported from the pristine download and hand-edited in Blender 5.2 LTS. Regenerate the import (discarding edits) with `npm run import-mesh -- petunias`; older Blender versions cannot open it.',
    upstream: 'https://sketchfab.com/3d-models/74c653b4413f40ba8ec753004b2deea0',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.petunias.readme',
  },
  'meshes.petunias': {
    path: 'data/raw/meshes/petunias/petunias.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'The petunia model flattened to one material over its baked atlases — what MESH_SOURCES.petunias actually points at. Baked from `petunias.blend`; regenerate with `npm run prebake-mesh -- petunias` (Blender, not CI), never by hand.',
    // `upstream` is the model this file DERIVES from, not a download URL: it is
    // what buildMeshes copies onto the generated row's `source`, and a local
    // path there would credit nothing.
    upstream: 'https://sketchfab.com/3d-models/74c653b4413f40ba8ec753004b2deea0',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.petunias.readme',
  },
  'meshes.petunias.readme': {
    path: 'data/raw/meshes/petunias/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the petunia model — author, model URL, CC BY 4.0, fetch date, checksum, the attribution string, and what the pre-bake does to it.',
  },
  'meshes.voyagerSource': {
    path: 'data/raw/meshes/voyager/Voyager Probe (B).glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA 3D Resources "Voyager Probe (B)" by Michael D. Carbajal (NASA media guidelines) — the untouched download, registered so the provenance chain is complete. buildMeshes never reads it: three materials and a placeholder cube go through the Blender pre-bake first.',
    upstream: 'https://science.nasa.gov/3d-resources/voyager-probe-b/',
    readme: 'meshes.voyager.readme',
  },
  'meshes.voyagerBlend': {
    path: 'data/raw/meshes/voyager/voyager.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'voyager.blend — the edited source the pre-bake opens, imported from the pristine download and hand-edited in Blender 5.2 LTS. Regenerate the import (discarding edits) with `npm run import-mesh -- voyager`; older Blender versions cannot open it.',
    upstream: 'https://science.nasa.gov/3d-resources/voyager-probe-b/',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.voyager.readme',
  },
  'meshes.voyager': {
    path: 'data/raw/meshes/voyager/voyager.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'The Voyager model flattened to one material over four baked 2048^2 atlases (albedo, normal, roughness, metallic) — what MESH_SOURCES.voyager actually points at. Baked from `voyager.blend`; regenerate with `npm run prebake-mesh -- voyager` (Blender, not CI), never by hand.',
    upstream: 'https://science.nasa.gov/3d-resources/voyager-probe-b/',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.voyager.readme',
  },
  'meshes.voyager.readme': {
    path: 'data/raw/meshes/voyager/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Voyager model — author, model URL, NASA media guidelines, fetch date, checksum, the attribution string, native units/axes, and what the pre-bake does to it.',
  },
  'meshes.phobosSource': {
    path: 'data/raw/meshes/phobos/PHOBOS_M003_GAS_V01.OBJ',
    kind: 'file',
    source: 'gitignored',
    description:
      'Gaskell Phobos shape model M003 (3,145,728 facets, km, IAU body frame, origin at the centre of mass) as NAIF serves it beside the Rosetta DSKs. buildMeshes never reads it: `npm run import-mesh -- phobos` dresses it and the pre-bake bakes its relief onto a decimated copy.',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/PHOBOS_M003_GAS_V01.OBJ',
    readme: 'meshes.phobos.readme',
  },
  'meshes.phobosAlbedo': {
    path: 'data/raw/meshes/phobos/Phobos_Viking_Mosaic_40ppd_DLRcontrol.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Phobos Viking Orbiter global mosaic, 40 ppd (14400x7200), DLR control network; planetocentric, east-positive, left edge -180. The import samples it 4.5 deg east of each surface point (measured registration against the shape relief).',
    upstream: 'https://planetarymaps.usgs.gov/mosaic/Phobos_Viking_Mosaic_40ppd_DLRcontrol.tif',
    readme: 'meshes.phobos.readme',
  },
  'meshes.phobosBlend': {
    path: 'data/raw/meshes/phobos/phobos.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'phobos.blend — the shape model in metres, smooth-shaded, wearing a rock material that samples the Viking mosaic by longitude/latitude; written by `npm run import-mesh -- phobos` from the two downloads above.',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/PHOBOS_M003_GAS_V01.OBJ',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.phobos.readme',
  },
  'meshes.phobos': {
    path: 'data/raw/meshes/phobos/phobos.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'Phobos decimated to 150k triangles with albedo, normal, roughness and metallic 4096^2 atlases baked from the full 3.1M-facet surface — what MESH_SOURCES.phobos points at. Regenerate with `npm run prebake-mesh -- phobos` (Blender, not CI).',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/PHOBOS_M003_GAS_V01.OBJ',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.phobos.readme',
  },
  'meshes.phobos.readme': {
    path: 'data/raw/meshes/phobos/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Phobos shape model and Viking mosaic — sources, licences, fetch date, checksums, frame and units, the colour registration, and how to rebuild.',
  },
  'meshes.deimosSource': {
    path: 'data/raw/meshes/deimos/DEIMOS_K005_THO_V01.OBJ',
    kind: 'file',
    source: 'gitignored',
    description:
      'Thomas Deimos shape model K005 (5,184 facets, km, IAU body frame, origin at the centre of mass) as NAIF serves it beside the Rosetta DSKs. No usable albedo map exists (the USGS basemap is shaded relief), so the import paints it the seed albedo.',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/DEIMOS_K005_THO_V01.OBJ',
    readme: 'meshes.deimos.readme',
  },
  'meshes.deimosBlend': {
    path: 'data/raw/meshes/deimos/deimos.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'deimos.blend — the shape model in metres, smooth-shaded, in a constant rock material; written by `npm run import-mesh -- deimos`.',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/DEIMOS_K005_THO_V01.OBJ',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.deimos.readme',
  },
  'meshes.deimos': {
    path: 'data/raw/meshes/deimos/deimos.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'Deimos with albedo, normal, roughness and metallic 4096^2 atlases — what MESH_SOURCES.deimos points at. Regenerate with `npm run prebake-mesh -- deimos` (Blender, not CI).',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/DEIMOS_K005_THO_V01.OBJ',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.deimos.readme',
  },
  'meshes.deimos.readme': {
    path: 'data/raw/meshes/deimos/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Deimos shape model — source, licence, fetch date, checksum, frame and units, and how to rebuild.',
  },
  'meshes.vestaSource': {
    path: 'data/raw/meshes/vesta/dawn_vesta_grv_icq0512_v1.obj',
    kind: 'file',
    source: 'gitignored',
    description:
      'Dawn gravity-team Vesta shape model icq0512 (3,145,728 plates, km, IAU_VESTA Claudia″ frame, origin at the centre of mass), converted one-off from the NAIF type-2 DSK `dawn_vesta_grv_icq0512_v1.bds` (README). `npm run import-mesh -- vesta` dresses it and the pre-bake bakes its relief onto a decimated copy.',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/dsk/dawn_vesta_grv_icq0512_v1.bds',
    readme: 'meshes.vesta.readme',
  },
  'meshes.vestaAlbedo': {
    path: 'data/raw/meshes/vesta/Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.8192.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Vesta Dawn FC HAMO clear-filter mosaic, NoData and the unlit north filled with the median and box-downsampled from 26704 to 8192 px wide (README); planetocentric, east-positive, Claudia″, left edge -180. The import samples it at 0 deg offset.',
    upstream: 'https://planetarymaps.usgs.gov/mosaic/Vesta_Dawn_FC_HAMO_Mosaic_Global_74ppd.tif',
    readme: 'meshes.vesta.readme',
  },
  'meshes.vestaBlend': {
    path: 'data/raw/meshes/vesta/vesta.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'vesta.blend — the shape model in metres, smooth-shaded, wearing a rock material that samples the HAMO mosaic by longitude/latitude; written by `npm run import-mesh -- vesta` from the two files above.',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/dsk/dawn_vesta_grv_icq0512_v1.bds',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.vesta.readme',
  },
  'meshes.vesta': {
    path: 'data/raw/meshes/vesta/vesta.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'Vesta decimated to 150k triangles with albedo, normal, roughness and metallic 4096^2 atlases baked from the full 3.1M-plate surface — what MESH_SOURCES.vesta points at. Regenerate with `npm run prebake-mesh -- vesta` (Blender, not CI).',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/dsk/dawn_vesta_grv_icq0512_v1.bds',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.vesta.readme',
  },
  'meshes.vesta.readme': {
    path: 'data/raw/meshes/vesta/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Vesta shape model and HAMO mosaic — sources, licences, fetch date, checksums, the DSK conversion and map preparation, frame and units, and how to rebuild.',
  },
  'meshes.ceresSource': {
    path: 'data/raw/meshes/ceres/dawn_ceres_grv_icq0256_v2.obj',
    kind: 'file',
    source: 'gitignored',
    description:
      'Dawn gravity-team Ceres shape model icq0256 (786,432 plates, km, IAU_CERES frame, origin at the centre of mass), converted one-off from the NAIF type-2 DSK `dawn_ceres_grv_icq0256_v2.bds` (README). `npm run import-mesh -- ceres` dresses it and the pre-bake bakes its relief onto a decimated copy.',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/dsk/dawn_ceres_grv_icq0256_v2.bds',
    readme: 'meshes.ceres.readme',
  },
  'meshes.ceresAlbedo': {
    path: 'data/raw/meshes/ceres/Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Ceres Dawn FC clear-filter controlled mosaic, 20 ppd (7383x3691), used as downloaded; planetocentric, east-positive, left edge 0. The import samples it 180 deg east of each surface point, which absorbs the 0 left edge.',
    upstream: 'https://planetarymaps.usgs.gov/mosaic/Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif',
    readme: 'meshes.ceres.readme',
  },
  'meshes.ceresBlend': {
    path: 'data/raw/meshes/ceres/ceres.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'ceres.blend — the shape model in metres, smooth-shaded, wearing a rock material that samples the Dawn mosaic by longitude/latitude; written by `npm run import-mesh -- ceres` from the two files above.',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/dsk/dawn_ceres_grv_icq0256_v2.bds',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.ceres.readme',
  },
  'meshes.ceres': {
    path: 'data/raw/meshes/ceres/ceres.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'Ceres decimated to 150k triangles with albedo, normal, roughness and metallic 4096^2 atlases baked from the full 786k-plate surface — what MESH_SOURCES.ceres points at. Regenerate with `npm run prebake-mesh -- ceres` (Blender, not CI).',
    upstream: 'https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/dsk/dawn_ceres_grv_icq0256_v2.bds',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.ceres.readme',
  },
  'meshes.ceres.readme': {
    path: 'data/raw/meshes/ceres/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Ceres shape model and Dawn mosaic — sources, licences, fetch date, checksums, the DSK conversion, frame and units, and how to rebuild.',
  },
  'meshes.bennuSource': {
    path: 'data/raw/meshes/bennu/bennu_g_00880mm_alt_obj_0000n00000_v020.obj',
    kind: 'file',
    source: 'gitignored',
    description:
      'OSIRIS-REx AltWG Bennu shape model v020 from OLA (3,145,728 plates, km, IAU_BENNU frame, origin at the centre of mass), converted one-off from the NAIF type-2 DSK `bennu_g_00880mm_alt_obj_0000n00000_v020.bds` (README). `npm run import-mesh -- bennu` dresses it and the pre-bake bakes its relief onto a decimated copy.',
    upstream:
      'https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/dsk/bennu_g_00880mm_alt_obj_0000n00000_v020.bds',
    readme: 'meshes.bennu.readme',
  },
  'meshes.bennuAlbedo': {
    path: 'data/raw/meshes/bennu/Bennu_global_ShapeV20_GndControl_ROLOphase_ALBEDO_8bit_v6.8192.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'USGS Bennu ShapeV20 normal-albedo mosaic (±55 deg only), NoData filled with the median and box-downsampled from 25134 to 8192 px wide (README); planetocentric, east-positive, left edge 0. The import samples it 180 deg east of each surface point, which absorbs the 0 left edge.',
    upstream:
      'https://planetarymaps.usgs.gov/mosaic/Bennu/Bennu_global_ShapeV20_GndControl_ROLOphase_ALBEDO_8bit_v6.tif',
    readme: 'meshes.bennu.readme',
  },
  'meshes.bennuBlend': {
    path: 'data/raw/meshes/bennu/bennu.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'bennu.blend — the shape model in metres, smooth-shaded, wearing a rock material that samples the albedo mosaic by longitude/latitude; written by `npm run import-mesh -- bennu` from the two files above.',
    upstream:
      'https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/dsk/bennu_g_00880mm_alt_obj_0000n00000_v020.bds',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.bennu.readme',
  },
  'meshes.bennu': {
    path: 'data/raw/meshes/bennu/bennu.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'Bennu decimated to 150k triangles with albedo, normal, roughness and metallic 4096^2 atlases baked from the full 3.1M-plate surface — what MESH_SOURCES.bennu points at. Regenerate with `npm run prebake-mesh -- bennu` (Blender, not CI).',
    upstream:
      'https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/dsk/bennu_g_00880mm_alt_obj_0000n00000_v020.bds',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.bennu.readme',
  },
  'meshes.bennu.readme': {
    path: 'data/raw/meshes/bennu/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Bennu shape model and albedo mosaic — sources, licences, fetch date, checksums, the DSK conversion and map preparation, frame and units, and how to rebuild.',
  },
  'meshes.hubbleSource': {
    path: 'data/raw/meshes/hubble/Hubble Space Telescope (A).glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA 3D Resources "Hubble Space Telescope (A)" (NASA media guidelines) — the untouched download. Only the GitHub mirror carries this textured variant; the model on NASA\'s own page is the untextured printable. buildMeshes never reads it: five materials and inch units go through the Blender import and pre-bake first.',
    upstream:
      'https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/Hubble%20Space%20Telescope%20(A)',
    readme: 'meshes.hubble.readme',
  },
  'meshes.hubbleBlend': {
    path: 'data/raw/meshes/hubble/hubble.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'hubble.blend — the edited source the pre-bake opens: the download scaled from inches to metres with the foil materials made metallic and bumped, all by `npm run import-mesh -- hubble` (Blender 5.2 LTS; older versions cannot open it), which regenerates it from the pristine download.',
    upstream:
      'https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/Hubble%20Space%20Telescope%20(A)',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.hubble.readme',
  },
  'meshes.hubble': {
    path: 'data/raw/meshes/hubble/hubble.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'The Hubble model flattened to one material over four baked 2048^2 atlases (albedo, normal, roughness, metallic) — what MESH_SOURCES.hubble actually points at. Baked from `hubble.blend`; regenerate with `npm run prebake-mesh -- hubble` (Blender, not CI), never by hand.',
    upstream:
      'https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/Hubble%20Space%20Telescope%20(A)',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.hubble.readme',
  },
  'meshes.hubble.readme': {
    path: 'data/raw/meshes/hubble/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Hubble model — source mirror, NASA media guidelines, fetch date, checksum, the attribution string, native units/axes, the material overrides and the Horizons refresh query behind the orbit row.',
  },
  'meshes.perseveranceSource': {
    path: 'data/raw/meshes/perseverance/Mars 2020 Perseverance Rover.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA 3D Resources "Mars 2020 Perseverance Rover" by Brian Kumanchik, NASA/JPL-Caltech (NASA media guidelines) — the untouched download. buildMeshes never reads it: 47 materials, 199k tris and a mast that only deploys mid-animation go through the Blender pre-bake first.',
    upstream: 'https://science.nasa.gov/3d-resources/mars-2020-perseverance-rover/',
    readme: 'meshes.perseverance.readme',
  },
  'meshes.perseveranceBlend': {
    path: 'data/raw/meshes/perseverance/perseverance.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'perseverance.blend — the edited source the pre-bake opens, imported from the pristine download and hand-edited in Blender 5.2 LTS. Regenerate the import (discarding edits) with `npm run import-mesh -- perseverance`; older Blender versions cannot open it.',
    upstream: 'https://science.nasa.gov/3d-resources/mars-2020-perseverance-rover/',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.perseverance.readme',
  },
  'meshes.perseverance': {
    path: 'data/raw/meshes/perseverance/perseverance.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'The Perseverance model posed mast-up, decimated to 100k tris and flattened to one material over four baked 2048^2 atlases (albedo, normal, roughness, metallic) — what MESH_SOURCES.perseverance actually points at. Baked from `perseverance.blend`; regenerate with `npm run prebake-mesh -- perseverance` (Blender, not CI), never by hand.',
    upstream: 'https://science.nasa.gov/3d-resources/mars-2020-perseverance-rover/',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.perseverance.readme',
  },
  'meshes.perseverance.readme': {
    path: 'data/raw/meshes/perseverance/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Perseverance model — author, model URL, NASA media guidelines, fetch date, checksum, the attribution string, native units/axes, and why the pre-bake picks an animation frame.',
  },
  'meshes.curiosityArchive': {
    path: 'data/raw/meshes/curiosity/Curiosity Rover (MSL) (Clean).zip',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA 3D Resources "Curiosity Rover (MSL) (Clean)" by Brian Kumanchik, NASA/JPL-Caltech (NASA media guidelines) — the download as served, a zip holding one .blend.',
    upstream: 'https://science.nasa.gov/3d-resources/curiosity-rover-msl/',
    readme: 'meshes.curiosity.readme',
  },
  'meshes.curiositySource': {
    path: 'data/raw/meshes/curiosity/Curiosity Rover (MSL) (Clean).blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'The Curiosity scene unzipped from the archive beside it — what `npm run import-mesh -- curiosity` opens. buildMeshes never reads it: 18 materials, cameras, lights and helper geometry go through the importer first.',
    upstream: 'https://science.nasa.gov/3d-resources/curiosity-rover-msl/',
    readme: 'meshes.curiosity.readme',
  },
  'meshes.curiosityBlend': {
    path: 'data/raw/meshes/curiosity/curiosity.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'curiosity.blend — the edited source the pre-bake opens, imported from the pristine download and hand-edited in Blender 5.2 LTS. Regenerate the import (discarding edits) with `npm run import-mesh -- curiosity`; older Blender versions cannot open it.',
    upstream: 'https://science.nasa.gov/3d-resources/curiosity-rover-msl/',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.curiosity.readme',
  },
  'meshes.curiosity': {
    path: 'data/raw/meshes/curiosity/curiosity.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'The Curiosity model flattened to one material over four baked 2048^2 atlases (albedo, normal, roughness, metallic) — what MESH_SOURCES.curiosity actually points at. Baked from `curiosity.blend`; regenerate with `npm run prebake-mesh -- curiosity` (Blender, not CI), never by hand.',
    upstream: 'https://science.nasa.gov/3d-resources/curiosity-rover-msl/',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.curiosity.readme',
  },
  'meshes.curiosity.readme': {
    path: 'data/raw/meshes/curiosity/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Curiosity model — author, model URL, NASA media guidelines, fetch date, checksums for both the zip and the .blend inside it, the attribution string, native units/axes, and the three source defects the pre-bake repairs.',
  },
  'meshes.merSource': {
    path: 'data/raw/meshes/mer/Mars Exploration Rover - Spirit and Opportunity.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'NASA 3D Resources "Mars Exploration Rover - Spirit and Opportunity" by NASA/JPL-Caltech (NASA media guidelines) — one model serving both rover bodies. NASA\'s own download link 404s; the URL below is the page, the working fetch is the GitHub mirror named in the README.',
    upstream:
      'https://science.nasa.gov/3d-resources/mars-exploration-rover-spirit-and-opportunity/',
    readme: 'meshes.mer.readme',
  },
  'meshes.merBlend': {
    path: 'data/raw/meshes/mer/mer.blend',
    kind: 'file',
    source: 'gitignored',
    description:
      'mer.blend — the edited source the pre-bake opens, imported from the pristine download and hand-edited in Blender 5.2 LTS. Regenerate the import (discarding edits) with `npm run import-mesh -- mer`; older Blender versions cannot open it.',
    upstream:
      'https://science.nasa.gov/3d-resources/mars-exploration-rover-spirit-and-opportunity/',
    fetcher: 'tools/meshes/prebake/importMesh.py',
    readme: 'meshes.mer.readme',
  },
  'meshes.mer': {
    path: 'data/raw/meshes/mer/mer.prebaked.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'The MER model posed deployed (panels out, mast up) and flattened to one material over four baked 2048^2 atlases (albedo, normal, roughness, metallic) — what MESH_SOURCES.mer actually points at. Baked from `mer.blend`; regenerate with `npm run prebake-mesh -- mer` (Blender, not CI), never by hand.',
    upstream:
      'https://science.nasa.gov/3d-resources/mars-exploration-rover-spirit-and-opportunity/',
    fetcher: 'tools/meshes/prebake/meshPrebake.py',
    readme: 'meshes.mer.readme',
  },
  'meshes.mer.readme': {
    path: 'data/raw/meshes/mer/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the MER model — author, model URL, the working GitHub-mirror fetch, NASA media guidelines, fetch date, checksum, the attribution string, native units/axes, and why the pre-bake picks an animation frame.',
  },
  'meshes.soendermarken': {
    path: 'data/raw/meshes/soendermarken/mesh.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'The scene-workbench crop of the 2019 leaf-on Søndermarken photogrammetry (group soendermarken-crop-2019, asset mesh-cropped) — 470,046 tris, one material, ENU metres. Copied from the workbench output rather than fetched; buildMeshes reads it directly, no pre-bake.',
    upstream: 'https://dataforsyningen.dk/ (Skråfotos 2019, via the scene-workbench bake)',
    readme: 'meshes.soendermarken.readme',
  },
  'meshes.soendermarken.readme': {
    path: 'data/raw/meshes/soendermarken/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the Søndermarken scan — workbench group, crop outline, ENU frame and anchor, licence, checksum.',
  },
  'meshes.sha256': {
    path: 'data/raw/meshes/meshes.sha256',
    kind: 'file',
    source: 'committed',
    description:
      'SHA-256 sidecar for the hand-downloaded mesh sources — the pristine downloads plus the four edited `<key>.blend` files; the pre-baked outputs are excluded, being rebuildable products rather than fetches. Also the list `npm run sync-r2-secure` backs up to R2, so a fresh checkout can restore without redoing the hand-download or the Blender edits.',
  },
  'meshes.readme': {
    path: 'data/raw/meshes/README.md',
    kind: 'file',
    source: 'committed',
    description: 'What `meshes.sha256` pins, the R2 backup, and the restore command.',
  },

  // ─── CelesTrak GP orbit data (Earth satellites) ────────────────────────

  celestrak: {
    path: 'data/raw/celestrak',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Holds `<group>.json`: CelesTrak GP mean elements (OMM JSON) for each `CELESTRAK_GROUPS` group, refetched at most every 2 h. Input to `build-satellites`; the daily Action fetches its own copy.',
    upstream: 'https://celestrak.org/NORAD/elements/gp.php',
    fetcher: 'tools/fetch/fetchCelestrak.ts',
    readme: 'celestrak.readme',
  },
  'celestrak.readme': {
    path: 'data/raw/celestrak/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the CelesTrak groups: the query, the groups and the download policy.',
  },

  // ─── MPCORB — the Minor Planet Center orbit database (asteroids) ──────

  mpcorb: {
    path: 'data/raw/mpcorb/MPCORB.DAT.gz',
    kind: 'file',
    source: 'gitignored',
    description:
      'MPCORB.DAT, gzipped: one 202-character line of osculating elements per minor planet, numbered objects first. Rewritten daily upstream; `build-asteroids` streams it through gunzip (no unpacked copy on disk).',
    upstream: 'https://www.minorplanetcenter.net/iau/MPCORB/MPCORB.DAT.gz',
    fetcher: 'tools/fetch/fetchMpcorb.ts',
    readme: 'mpcorb.readme',
  },
  'mpcorb.readme': {
    path: 'data/raw/mpcorb/README.md',
    kind: 'file',
    source: 'committed',
    description:
      "MPC's export-format column table, the packed number and date rules, the orbit-type values and the header's terms, each with its source URL.",
  },

  // ─── JPL Small-Body Database (asteroid diameters for the card)

  'sbdb.diameters': {
    path: 'data/raw/sbdb/diameters.json',
    kind: 'file',
    source: 'gitignored',
    description:
      'The SBDB Query API answer, verbatim: every numbered asteroid with a diameter, fields `pdes` (the number), `diameter` (km), `albedo` and `diameter_sigma`, as strings or null. `build-asteroids` joins it to MPCORB by number.',
    upstream: 'https://ssd-api.jpl.nasa.gov/sbdb_query.api',
    fetcher: 'tools/fetch/fetchSbdbDiameters.ts',
    readme: 'sbdb.readme',
  },
  'sbdb.readme': {
    path: 'data/raw/sbdb/README.md',
    kind: 'file',
    source: 'committed',
    description:
      "The query, the response layout, JPL's fair-use policy and citation request, and the copy behind the bake.",
  },

  // ─── JPL Horizons planet and moon vectors (ephemeris-correction fit input)

  horizons: {
    path: 'data/raw/horizons',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Holds `<centre>/<id>.csv` (`jd,x_km,y_km,z_km`, named by the row id, not its Horizons target): ICRF positions of every `HORIZONS_BODIES` row relative to its Horizons centre (`500@10/` = the planets, Vesta, Ceres and Bennu, heliocentric, 1-day; `500@599/`, `500@699/`, `500@799/` and `500@899/` = the Jupiter, Saturn, Uranus and Neptune moons, parent-centred, ≤ P/16), 1900–2100 (Bennu 2007–2054), UT time tags. Input to `build-ephemeris-corrections`. `500@10/` also holds the Voyager state vectors and their `fetch-voyager-windows` files, read by `build-sampled-tracks`.',
    upstream: 'https://ssd.jpl.nasa.gov/api/horizons.api',
    fetcher: 'tools/fetch/fetchHorizons.ts',
    readme: 'horizons.readme',
  },
  'horizons.readme': {
    path: 'data/raw/horizons/README.md',
    kind: 'file',
    source: 'committed',
    description: 'Provenance for the Horizons vectors — the exact query, body table and span.',
  },

  // ─── Live cloud bake (tools/cloud-bake-rs) ────────────────────────────

  'clouds.cache': {
    path: 'data/raw/clouds/cache',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Cloud bake download cache: one `<YYYY-MM-DD>/` directory per baked day (granules, mosaics, geostationary frames, calibration probe). Eviction = deleting a day directory.',
    upstream: 'https://gibs.earthdata.nasa.gov/ and https://view.eumetsat.int/',
    fetcher: 'tools/cloud-bake-rs',
    readme: 'clouds.readme',
  },
  'clouds.readme': {
    path: 'data/raw/clouds/README.md',
    kind: 'file',
    source: 'committed',
    description: 'Provenance and licences for the live cloud bake inputs.',
  },

  // ─── Eye (photoreal eye Layer) — all hand-run, read by tools/eye/buildEyeAssets.ts ───

  'eye.model': {
    path: 'data/raw/eye/rloct/whole-eye-de98-shell.glb',
    kind: 'file',
    source: 'gitignored',
    description:
      'The whole-eye model (1 unit = 1 mm, +z out of the eye, cornea apex at the origin): the RLOCT scan eye assembled by packages/eye-bench/scripts/blender/whole_eye.py, which writes this GLB beside data/raw/eye/rloct/whole-eye-de98.blend. Cornea and sclera (with the optic nerve grafted on) are one node, `outer shell`, split by material; the extraocular muscles and the trochlea are nodes of their own. Hand-run; no fetcher.',
    readme: 'eye.readme',
  },
  'eye.irisRelief': {
    path: 'data/raw/eye/iris/polar_relief.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'The iris as a polar strip: RGB colour, ALPHA = relief height (data, not coverage). Produced from the iris photograph by packages/eye-bench/scripts/deriveIrisRelief.py.',
    readme: 'eye.readme',
  },
  'eye.scleraDisc': {
    path: 'data/raw/eye/sclera/sclera_disc.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'The sclera disc map: RGB albedo, ALPHA = vessel relief (data, not coverage). Produced by packages/eye-bench/scripts/growScleraVessels.py.',
    readme: 'eye.readme',
  },
  'eye.nerveSheath': {
    path: 'data/raw/eye/sclera/nerve_sheath.png',
    kind: 'file',
    source: 'gitignored',
    description:
      "The optic nerve sheath's map, the sclera map's encoding in its own chart (nerve_sheath.json beside it). Produced with the sclera map by packages/eye-bench/scripts/growScleraVessels.py from a whole_eye.py build's -nerve.json.",
    readme: 'eye.readme',
  },
  'eye.nerveSheathChart': {
    path: 'data/raw/eye/sclera/nerve_sheath.json',
    kind: 'file',
    source: 'gitignored',
    description:
      "The nerve sheath map's chart (axis origin, direction, reference, v range): how a position maps into nerve_sheath.png. Written with it by packages/eye-bench/scripts/growScleraVessels.py (chart maths in nerveSheathChart.py).",
    readme: 'eye.readme',
  },
  'eye.retinaMaterial': {
    path: 'data/raw/eye/retina/retina_material.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'The retina material, 4096² RGBA8: RGB = vessel-free fundus albedo (sRGB-coded, per-channel scale in eye.retinaDisc), ALPHA = vessel optical depth (data, not coverage). Produced by packages/eye-bench/scripts/buildRetinaMap.py.',
    readme: 'eye.readme',
  },
  'eye.retinaRelief': {
    path: 'data/raw/eye/retina/retina_relief.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'The retina relief, 4096² RGBA8 linear: R = vessel oxygenation share, G B = tangent-space shading normal x y, ALPHA = height (data). Produced by packages/eye-bench/scripts/buildRetinaMap.py.',
    readme: 'eye.readme',
  },
  'eye.retinaDisc': {
    path: 'data/raw/eye/retina/retina_disc.json',
    kind: 'file',
    source: 'gitignored',
    description:
      'The retina map sidecar: its projection and, under `material`, the decode constants of the two retina textures. Written by packages/eye-bench/scripts/buildRetinaMap.py.',
    readme: 'eye.readme',
  },
  'eye.tissueMap': {
    path: 'data/raw/eye/tissue/tissue-map.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'The eye’s meridian section, 512 x 1024 RGBA8 over (r, z), 25 um per texel: R = tissue id << 4 | nearest other id (never filtered), G = signed border distance, B = depth through the tissue, ALPHA = polar angle (all data). Layout and id table in tissue-map.json beside it, mirrored in shaders/eye/cutFaceFragment.wesl and eyeTissues.constant.ts. Produced by packages/eye-bench/scripts/buildTissueMap.py.',
    readme: 'eye.readme',
  },
  'eye.muscleDetail': {
    path: 'data/raw/eye/muscle/muscle_detail.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'The extraocular muscles’ tiling fine-detail map, 512² RGBA8 linear over 1 mm across x 4 mm along the fibres: R = single-fibre slope across, G = cross-wrinkle slope along (128 = flat), B = crease occlusion between fibres, ALPHA = glint mask (all data). Generated, seeded, from no input by packages/eye-bench/scripts/buildMuscleDetail.py.',
    readme: 'eye.readme',
  },
  'eye.foveaDetail': {
    path: 'data/raw/eye/retina/fovea_detail.png',
    kind: 'file',
    source: 'gitignored',
    description:
      'The fovea’s vessel net for a close look, 1400² RGBA8 linear over 2.8 mm square on the pit, 2 um per texel (all data): R = signed distance to the nearest superficial vessel wall over -20..12 um, B = that vessel’s radius over 20 um, G = the deep plexus’s blood chord (softened by the tissue above) over 8 um, A = the local mean capillary chord over 8 um. Smooth tubes traced from OCTA-500 subject 10334’s plexus flow and GT_LargeVessel (eye.retinaOct) plus a ring closing its GT_FAZ outline, by packages/eye-bench/scripts/buildFoveaDetail.py.',
    readme: 'eye.readme',
  },
  'eye.retinaOct': {
    path: 'data/raw/eye/octa500/derived',
    kind: 'directory',
    source: 'gitignored',
    description:
      'OCTA-500 subject 10334 around the fovea: oct-10334-flat.npy (f32 [160, 300, 300], the OCT flattened to Bruch’s membrane and denoised), oct-10334-layers.npy (f32 [6, 304, 304] fractional rows: six smoothed boundaries, BM last and also the flattening reference), oct-10334-flow.npy (f32 [2, 300, 300], the superficial and deep capillary plexus flow shares from the OCTA volume, on the flattened volume’s grid) and oct-10334.json (geometry). Produced from data/raw/eye/octa500/extracted by packages/eye-bench/scripts/buildRetinaOct.py.',
    readme: 'eye.readme',
  },
  'eye.env': {
    path: 'data/raw/eye/env',
    kind: 'directory',
    source: 'gitignored',
    description:
      'Prefiltered HDR environment cube maps: environments.json (the index) plus per-environment `<id>.cube.f16`, `<id>.json` and `<id>.preview.png`, baked from Poly Haven CC0 equirects in env/src/ by packages/eye-bench/scripts/bakeEnvironments.py. The build copies the indexed files only.',
    upstream: 'https://polyhaven.com/hdris',
    readme: 'eye.readme',
  },
  'eye.readme': {
    path: 'data/raw/eye/README.md',
    kind: 'file',
    source: 'committed',
    description:
      'Provenance for the eye inputs: where each file comes from, the script that regenerates it, licences.',
  },

  // ─── StarNet++ weights (famous-galaxy curator) ────────────────────────

  'starnet.weights': {
    path: 'data/starnet/StarNet2_weights.pt',
    kind: 'file',
    source: 'gitignored',
    description:
      'StarNet++ trained weights, used by the famous-galaxy curator for star-removal preview. Downloaded manually.',
  },
} as const satisfies Record<string, RawDataEntry>;

export type RawDataKey = keyof typeof RAW_DATA;

/**
 * Resolve a registry key to an absolute filesystem path.
 *
 * Throws nothing — registry keys are compile-time-checked by
 * `RawDataKey`, and the entries are static.  Disk existence is the
 * caller's problem (a missing fetcher output should fail loudly in
 * the fetcher's own error path, not here).
 */
export function rawDataPath(key: RawDataKey): string {
  return resolve(RAW_DATA[key].path);
}
