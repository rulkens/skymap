/**
 * Publish the deploy artefacts to the `cosmomap-data` R2 bucket.
 *
 * The .bin catalogs are gitignored build outputs (~370 MB) that blow past
 * Workers Assets' per-file cap and don't change on every code push, so the
 * static shell and the data ship on separate tracks — see docs/DEPLOY.md.
 *
 * This file is the entry point and nothing else: it assembles the GROUPS
 * table and runs it. Selection, transport, diffing and purging live in `r2/`.
 */
import { fileURLToPath } from 'node:url';
import { readEnvProductionValue } from '../utils/io/readEnvProductionValue';
import type { R2SyncGroup } from './@types/R2SyncGroup';
import { publishOfflineInventory } from './r2/publishOfflineInventory';
import { collectDataFiles } from './r2/collectDataFiles';
import { collectDataManifest } from './r2/collectDataManifest';
import { collectSurfaceTileManifest } from './r2/collectSurfaceTileManifest';
import { collectSurfaceTiles } from './r2/collectSurfaceTiles';
import { collectOctreeChunks } from './r2/collectOctreeChunks';
import { OCTREE_CATALOGS } from './r2/octreeCatalogs';
import { collectExtraFiles, missingExtraFiles } from './r2/collectExtraFiles';
import { collectHiResImages } from './r2/collectHiResImages';
import { collectMeshSources } from './r2/collectMeshSources';
import { collectCloudInputs } from './r2/collectCloudInputs';
import { collectTextureImages } from './r2/collectTextureImages';
import { DATA_FAMILIES } from './r2/dataFamilies';
import { groupByDataFamily } from './r2/groupByDataFamily';
import { formatDryRunListing } from './r2/formatDryRunListing';
import { purgeCloudflareCache } from './r2/purgeCloudflareCache';
import { MISSING_CREDENTIALS_HELP, readRcloneCredentials } from './r2/rcloneEnv';
import { syncGroup, type R2SyncContext } from './r2/syncGroup';
import { immutableKeyClashReport } from './r2/immutableKeyClashReport';
import { listRemoteHashes } from './r2/listRemoteHashes';
import { hashLocalFiles } from './r2/hashLocalFiles';
import { refusesOverwrite } from './r2/refusesOverwrite';
import { RAW_DATA } from '../utils/io/rawDataRegistry';
import { SURFACE_TILE_REGISTRY } from '../../src/layers/body/surfaceTiles/format/data/surfaceTileRegistry';
import { OCTREE_FAMILIES } from '../../src/data/octree/octreeFamilies';

const DATA_DIR = 'public/data';
const HIRES_DIR = 'public/data/images/famous-hires';
const TEXTURES_DIR = 'public/data/images/textures';
const IMAGES_DIR = 'public/data/images';

const BUCKET = 'cosmomap-data';
/**
 * One day. These artefacts are content-stable but not hash-fingerprinted (the
 * URL is hard-coded in the runtime), so this caps how long a stale catalog can
 * be served if the post-sync purge is skipped.
 */
const DAY = 'public, max-age=86400';
/** A given tile key's bytes never change once baked, so it can cache forever. */
const IMMUTABLE = 'public, max-age=31536000, immutable';
/** For the one pointer file whose bytes are expected to change every sync. */
const NO_CACHE = 'public, max-age=0, must-revalidate';

/** Public URL the CDN serves R2 from — single source of truth in `.env.production`. */
const R2_PUBLIC_URL = readEnvProductionValue('VITE_DATA_BASE_URL');

function buildGroups(): R2SyncGroup[] {
  const dataFiles = groupByDataFamily(collectDataFiles(DATA_DIR));
  return [
    // Every upload here is content-hashed by build-data-manifest, so the
    // bytes at a given key never change — no TTL to wait out, no purge to run.
    ...DATA_FAMILIES.flatMap((family): R2SyncGroup[] => {
      const files = dataFiles.get(family);
      if (files === undefined) return [];
      return [
        {
          label: `public/data: ${family.label}`,
          files,
          transport: { kind: 'wrangler' },
          cacheControl: IMMUTABLE,
          purge: false,
          gzipOnWire: family.gzipOnWire,
          offline: true,
        },
      ];
    }),
    {
      label: 'Hi-res famous-galaxy images',
      files: collectHiResImages(HIRES_DIR),
      transport: { kind: 'wrangler' },
      cacheControl: DAY,
      purge: true,
      gzipOnWire: false,
      offline: true,
    },
    {
      label: 'Planet-surface textures',
      files: collectTextureImages(TEXTURES_DIR),
      transport: { kind: 'wrangler' },
      cacheControl: DAY,
      purge: true,
      gzipOnWire: false,
      offline: true,
    },
    {
      label: 'Extra files',
      files: collectExtraFiles(),
      transport: { kind: 'wrangler' },
      cacheControl: DAY,
      purge: true,
      gzipOnWire: false,
      offline: false,
    },
    // `no-cache`, not immutable: an edited `.blend` is re-saved under the same
    // key, so an immutable header would hand a restore the pre-edit bytes. `bulk`
    // because rclone uploads multipart: wrangler refuses files over 300 MiB (Vesta's mosaic).
    {
      label: 'Mesh sources',
      files: collectMeshSources(RAW_DATA['meshes.dir'].path),
      transport: {
        kind: 'bulk',
        localRoot: RAW_DATA['meshes.dir'].path,
        keyRoot: RAW_DATA['meshes.dir'].path,
        refuseOverwrite: false,
      },
      cacheControl: NO_CACHE,
      purge: false,
      gzipOnWire: false,
      offline: false,
    },
    // The nightly clouds leg fetches these from here, not NASA (fetch-cloud-inputs). Immutable
    // because textures.sha256 pins every byte: a changed file would fail that check anyway.
    {
      label: 'Cloud bake inputs',
      files: collectCloudInputs('.'),
      transport: {
        kind: 'bulk',
        localRoot: RAW_DATA['textures.dir'].path,
        keyRoot: RAW_DATA['textures.dir'].path,
        refuseOverwrite: false,
      },
      cacheControl: IMMUTABLE,
      purge: false,
      gzipOnWire: false,
      offline: false,
    },
    // One tiles group per `SURFACE_TILE_REGISTRY` row, all before every manifest
    // group below; a row whose bake never ran contributes `[]` from both collectors.
    ...Object.values(SURFACE_TILE_REGISTRY).map(
      ({ manifestKey }): R2SyncGroup => ({
        label: `Surface tiles (${manifestKey})`,
        files: collectSurfaceTiles(IMAGES_DIR, manifestKey),
        transport: {
          kind: 'bulk',
          localRoot: IMAGES_DIR,
          keyRoot: 'data/images',
          refuseOverwrite: true,
        },
        cacheControl: IMMUTABLE,
        purge: false,
        gzipOnWire: false,
        offline: true,
      }),
    ),
    // Content-hashed by the bake and named only by their index, which the data manifest
    // below points at. The roots are the epoch dir, so a second index's subtree rides here too.
    ...OCTREE_CATALOGS.map(
      (catalog): R2SyncGroup => ({
        label: `Octree chunks (${catalog.family}/${catalog.name})`,
        files: collectOctreeChunks(DATA_DIR, catalog),
        transport: {
          kind: 'bulk',
          localRoot: `public/data/${OCTREE_FAMILIES[catalog.family].dataPrefix}`,
          keyRoot: `data/${OCTREE_FAMILIES[catalog.family].dataPrefix}`,
          refuseOverwrite: false,
        },
        cacheControl: IMMUTABLE,
        purge: false,
        gzipOnWire: true,
        offline: true,
      }),
    ),
    // Each row's manifest is the pointer the runtime reads to discover that
    // row's tiles, so it must never name tiles this same run hasn't
    // finished uploading — hence every tiles group above every manifest
    // group, not just this row's own pair.
    ...Object.values(SURFACE_TILE_REGISTRY).map(
      ({ manifestKey }): R2SyncGroup => ({
        label: `Surface tile manifest (${manifestKey})`,
        files: collectSurfaceTileManifest(IMAGES_DIR, manifestKey),
        transport: { kind: 'wrangler' },
        cacheControl: DAY,
        purge: true,
        gzipOnWire: true,
        offline: true,
      }),
    ),
    // Must stay last of all: it's the pointer the runtime reads to resolve
    // every logical data path, so it must never name a hashed file this run
    // hasn't finished uploading — the same rule as the surface tile
    // manifests above, one level up.
    {
      label: 'Data manifest',
      files: collectDataManifest(DATA_DIR),
      transport: { kind: 'wrangler' },
      cacheControl: NO_CACHE,
      purge: true,
      // Manifests are JSON, which gzip shrinks.
      gzipOnWire: true,
      offline: true,
    },
  ];
}

async function main(): Promise<void> {
  const groups = buildGroups();
  const rcloneCredentials = readRcloneCredentials();
  const dryRun = process.argv.includes('--dry-run');
  const total = groups.reduce((n, g) => n + g.files.length, 0);
  if (dryRun) {
    for (const line of formatDryRunListing(groups)) console.log(line);
    // stderr from here on, so the listing on stdout stays byte-stable (see formatDryRunListing).
    if (rcloneCredentials === null) {
      console.error(
        'Immutable-key preflight skipped: no R2 S3 credentials (sync-r2-secure loads them).',
      );
      return;
    }
  } else {
    if (total === 0) {
      console.error(`No matching files in ${DATA_DIR}.  Run npm run build-tiers first.`);
      process.exit(1);
    }
    const needsRclone = groups.some((g) => g.transport.kind === 'bulk' && g.files.length > 0);
    if (needsRclone && rcloneCredentials === null) {
      console.error(MISSING_CREDENTIALS_HELP);
      process.exit(1);
    }
  }

  // One listing of every key this run compares, shared by the preflight and the
  // wrangler skip; a bulk group that may overwrite diffs inside rclone instead.
  const compared = groups.filter((g) => g.transport.kind === 'wrangler' || refusesOverwrite(g));
  const remoteHashes =
    rcloneCredentials === null
      ? null
      : listRemoteHashes(
          compared.flatMap((g) => g.files.map((f) => f.r2Key)),
          BUCKET,
          rcloneCredentials,
        );
  // A key not on R2 uploads regardless, so with a listing only keys already there get hashed.
  const localHashes = hashLocalFiles(compared, (key) => remoteHashes?.has(key) ?? true);
  const clashes =
    remoteHashes === null ? [] : immutableKeyClashReport(groups, localHashes, remoteHashes);
  if (clashes.length > 0) {
    for (const line of clashes) console.error(line);
    process.exit(1);
  }
  if (dryRun) return;

  console.log(
    `Syncing ${total} file(s) to r2://${BUCKET}/data/\n` +
      groups.map((g) => `  ${g.files.length.toString().padStart(6)}  ${g.label}`).join('\n'),
  );

  const ctx: R2SyncContext = {
    bucket: BUCKET,
    publicUrl: R2_PUBLIC_URL,
    rcloneCredentials,
    remoteHashes,
    localHashes,
  };
  // Every key we wrote that the CDN must be told about. Groups whose content
  // is immutable by construction stay out of this list on purpose.
  const touchedKeys: string[] = [];
  let uploaded = 0;
  let delegated = 0;
  for (const group of groups) {
    const result = await syncGroup(group, ctx, touchedKeys);
    uploaded += result.uploaded;
    delegated += result.delegated;
  }
  const inventoryError = publishOfflineInventory(groups, touchedKeys, BUCKET, NO_CACHE);

  const missing = missingExtraFiles();
  if (missing.length > 0) {
    console.log('\n⚠ Skipped (file not present locally):');
    for (const { localPath } of missing) console.log(`  ${localPath}`);
    console.log(
      '  To include, run `npm run fetch-hyperleda` then `gzip -k -9 data/raw/hyperleda/hyperleda_pa.csv`.',
    );
  }

  console.log(
    `\n✓ Synced ${total} file(s) to r2://${BUCKET}/data/` +
      ` (${uploaded} uploaded, ${total - uploaded - delegated} unchanged` +
      (delegated > 0 ? `, ${delegated} via rclone — see its stats above` : '') +
      ')',
  );

  console.log('\n--- Cloudflare CDN cache purge ---\n');
  if (touchedKeys.length === 0) {
    console.log('  nothing changed — edge cache already current.');
  } else {
    await purgeCloudflareCache(touchedKeys, R2_PUBLIC_URL);
  }

  if (inventoryError !== null) {
    console.error(`\n✗ Offline inventory not published: ${inventoryError}`);
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
