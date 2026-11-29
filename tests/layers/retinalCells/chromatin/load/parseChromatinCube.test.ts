/**
 * bakeChromatinCube.py writes the cube and parseChromatinCube reads it by byte offset: a layout
 * drift on either side would draw nucleosomes from garbage. A small hand-built file pins the offsets
 * and the refusals; the real bake, where this checkout has it, must read as the cube it describes.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CHROMATIN_CUBE_MAGIC,
  CHROMATIN_CUBE_PATH,
  CHROMATIN_CUBE_VERSION,
  CHROMATIN_EMPTY_KIND,
  CHROMATIN_ITEM_WORDS,
} from '../../../../../src/layers/retinalCells/chromatin/data/chromatinCube.constants';
import { parseChromatinCube } from '../../../../../src/layers/retinalCells/chromatin/load/parseChromatinCube';

function fileOf(version = CHROMATIN_CUBE_VERSION, extraBytes = 0): ArrayBuffer {
  const chunkItems = 2;
  const header = new DataView(new ArrayBuffer(24));
  [CHROMATIN_CUBE_MAGIC, version].forEach((v, i) => header.setUint32(4 * i, v, true));
  header.setFloat32(8, 1000, true);
  [chunkItems, 1, 1].forEach((v, i) => header.setUint32(12 + 4 * i, v, true));
  const kinds = new Float32Array([6, 6, 3.3, 0]);
  const chunks = new Float32Array([-10, -10, -10, 0.5, 10, 10, 10, 0]);
  const items = new Uint32Array(chunkItems * CHROMATIN_ITEM_WORDS).map((_, i) => i);
  const out = new Uint8Array(24 + 16 + 32 + items.byteLength + extraBytes);
  out.set(new Uint8Array(header.buffer), 0);
  out.set(new Uint8Array(kinds.buffer), 24);
  out.set(new Uint8Array(chunks.buffer), 40);
  out.set(new Uint8Array(items.buffer), 72);
  return out.buffer;
}

describe('parseChromatinCube', () => {
  it('reads each section where the bake writes it', () => {
    const cube = parseChromatinCube(fileOf());
    expect([cube.cubeNm, cube.chunkItems, cube.chunkCount]).toEqual([1000, 2, 1]);
    expect(Array.from(cube.kinds)).toEqual([6, 6, Math.fround(3.3), 0]);
    expect(cube.chunks[3]).toBe(0.5);
    expect(Array.from(cube.items)).toEqual(
      Array.from({ length: 2 * CHROMATIN_ITEM_WORDS }, (_, i) => i),
    );
  });

  it('refuses another version or a cut-short file', () => {
    expect(() => parseChromatinCube(fileOf(1))).toThrow(/version 1/);
    expect(() => parseChromatinCube(fileOf(CHROMATIN_CUBE_VERSION, 4))).toThrow(/bytes/);
  });

  const baked = join(process.cwd(), 'public/data', CHROMATIN_CUBE_PATH);
  it.skipIf(!existsSync(baked))(
    'reads the local bake as nucleosomes and machines in a 1 µm cube',
    () => {
      const bytes = readFileSync(baked);
      const cube = parseChromatinCube(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      );
      const counts = [0, 0, 0, 0];
      for (let i = 0; i < cube.items.length / CHROMATIN_ITEM_WORDS; i++) {
        const at = i * CHROMATIN_ITEM_WORDS;
        const kind = cube.items[at + 3]! & 0xff;
        if (kind === CHROMATIN_EMPTY_KIND) continue;
        counts[kind]!++;
        const centre = new Float32Array(cube.items.buffer, cube.items.byteOffset + 4 * at, 3);
        expect(Math.max(...centre.map(Math.abs))).toBeLessThanOrEqual(cube.cubeNm / 2);
      }
      // rules.md: 72 630 nucleosomes, and the placed cohesin, CTCF and Pol II.
      expect(counts).toEqual([72630, 157, 97, 37]);
    },
  );
});
