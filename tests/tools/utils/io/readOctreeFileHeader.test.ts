import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  OCTREE_CHUNK_MAGIC,
  OCTREE_HEADER_BYTES_OFFSET,
  OCTREE_JSON_OFFSET,
} from '../../../../src/data/octree/octreeFormat';
import type { OctreeChunkHeader } from '../../../../src/@types/octree/OctreeChunkHeader';
import { readOctreeHeader } from '../../../../src/data/octree/readOctreeHeader';
import { starOctreeFixturePath } from '../../../helpers/octree/starOctreeFixturePath';
import { readOctreeFileHeader } from '../../../../tools/utils/io/readOctreeFileHeader';

describe('readOctreeFileHeader', () => {
  let dir = '';
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('reads the header of an object cut off right after it, as the whole object reads', () => {
    const chunksDir = join(starOctreeFixturePath('tiny'), 'stars');
    const OBJECT = readFileSync(join(chunksDir, readdirSync(chunksDir)[0]!));
    dir = mkdtempSync(join(tmpdir(), 'octree-header-'));
    const headerBytes = new DataView(OBJECT.buffer, OBJECT.byteOffset).getUint32(
      OCTREE_HEADER_BYTES_OFFSET,
      true,
    );
    const path = join(dir, 'chunk.bin');
    writeFileSync(path, OBJECT.subarray(0, OCTREE_JSON_OFFSET + headerBytes));

    const whole = readOctreeHeader<OctreeChunkHeader>(
      new Uint8Array(OBJECT).buffer,
      OCTREE_CHUNK_MAGIC,
    );
    expect(readOctreeFileHeader<OctreeChunkHeader>(path, OCTREE_CHUNK_MAGIC)).toEqual(whole.header);
  });
});
