/**
 * Listing a star index's chunks reads only headers: a chunk not on disk is asked for by a
 * ranged GET, never its whole body, so a `--dry-run` moves kilobytes, not the catalog.
 */
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { octreeChunkPaths } from '../../../tools/fetch/fetchPrebuiltData';
import { starOctreeFixturePath } from '../../helpers/octree/starOctreeFixturePath';


const HOST = 'https://data.test';

describe('octreeChunkPaths', () => {
  const dirs: string[] = [];
  afterEach(() => {
    vi.unstubAllGlobals();
    for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('lists every depth from ranged header reads, writing nothing', async () => {
    const remote = fs.mkdtempSync(join(tmpdir(), 'fetch-remote-'));
    const local = fs.mkdtempSync(join(tmpdir(), 'fetch-local-'));
    dirs.push(remote, local);
    const epochDir = join(remote, 'star-catalog/v2');
    // The `chunked` fixture nests chunks three deep, so some are named only by another chunk.
    fs.cpSync(starOctreeFixturePath('chunked'), epochDir, { recursive: true });
    const served: { path: string; ranged: boolean }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: { headers?: Record<string, string> }) => {
        const path = url.slice(`${HOST}/data/`.length);
        const body = fs.readFileSync(join(remote, path));
        const range = /^bytes=0-(\d+)$/.exec(init?.headers?.Range ?? '');
        const end = range ? Math.min(Number(range[1]) + 1, body.length) : body.length;
        served.push({ path, ranged: range !== null });
        return new Response(body.subarray(0, end), { status: range ? 206 : 200 });
      }),
    );

    const paths = await octreeChunkPaths(
      HOST,
      local,
      { family: 'star', name: 'stars' },
      'star-catalog/v2/stars.bin',
    );

    const baked = fs.readdirSync(join(epochDir, 'stars'));
    expect(paths.sort()).toEqual(baked.map((name) => `star-catalog/v2/stars/${name}`).sort());
    const chunkReads = served.filter((s) => s.path.includes('/stars/'));
    expect(chunkReads.length).toBe(baked.length);
    expect(chunkReads.every((r) => r.ranged)).toBe(true);
    expect(fs.readdirSync(local)).toEqual([]);
  });
});
