/**
 * The chunk upload list comes from the index header, not the disk: a stale chunk from an
 * earlier bake must stay off it, and every listed path must exist under the bulk group's
 * `star-catalog/v2` root, or rclone would upload a partial or escaped tree.
 */
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { OCTREE_INDEX_MAGIC } from '../../../../src/data/octree/octreeFormat';
import type { OctreeIndexHeader } from '../../../../src/@types/octree/OctreeIndexHeader';
import { collectOctreeChunks } from '../../../../tools/deploy/r2/collectOctreeChunks';
import { contentHash8 } from '../../../../tools/utils/data/contentHash8';
import { readOctreeFileHeader } from '../../../../tools/utils/io/readOctreeFileHeader';
import { starOctreeFixturePath } from '../../../helpers/octree/starOctreeFixturePath';


const STARS = { family: 'star', name: 'stars' } as const;

describe('collectOctreeChunks', () => {
  const dirs: string[] = [];
  const tempDataDir = () => {
    const d = fs.mkdtempSync(join(tmpdir(), 'star-chunks-'));
    dirs.push(d);
    return d;
  };
  afterEach(() => {
    for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('lists exactly the chunks the headers name at every depth, under the stars/ dir', () => {
    const dataDir = tempDataDir();
    const epochDir = join(dataDir, 'star-catalog/v2');
    // The `chunked` fixture nests chunks three deep, so some are named only by another chunk.
    fs.cpSync(starOctreeFixturePath('chunked'), epochDir, { recursive: true });
    const header = readOctreeFileHeader<OctreeIndexHeader>(
      join(epochDir, 'stars.bin'),
      OCTREE_INDEX_MAGIC,
    );
    const baked = fs.readdirSync(join(epochDir, 'stars'));
    const hashed = `stars.${contentHash8(fs.readFileSync(join(epochDir, 'stars.bin')))}.bin`;
    fs.renameSync(join(epochDir, 'stars.bin'), join(epochDir, hashed));
    fs.writeFileSync(join(epochDir, 'stars', '0-0.deadbeef.bin'), 'stale');
    fs.writeFileSync(
      join(dataDir, 'manifest.json'),
      JSON.stringify({ 'star-catalog/v2/stars.bin': `star-catalog/v2/${hashed}` }),
    );

    const uploads = collectOctreeChunks(dataDir, STARS);

    expect(header.stats.chunkCount).toBeGreaterThan(header.chunks.length);
    expect(uploads.map((u) => u.r2Key).sort()).toEqual(
      baked.map((name) => `data/star-catalog/v2/stars/${name}`).sort(),
    );
    for (const { localPath, r2Key } of uploads) {
      expect(fs.existsSync(localPath)).toBe(true);
      expect(`data/star-catalog/v2/${relative(epochDir, localPath)}`).toBe(r2Key);
    }
  });

  it('returns [] without an index', () => {
    const dataDir = tempDataDir();
    expect(collectOctreeChunks(dataDir, STARS)).toEqual([]);
    fs.writeFileSync(
      join(dataDir, 'manifest.json'),
      JSON.stringify({ 'galaxy-catalog/v9/2mrs.bin': 'galaxy-catalog/v9/2mrs.a3f19c2e.bin' }),
    );
    expect(collectOctreeChunks(dataDir, STARS)).toEqual([]);
  });
});
