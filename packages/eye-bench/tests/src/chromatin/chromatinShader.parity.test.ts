/**
 * The chromatin's shaders read records the CPU packs by float offset (writeChromatinTile, the
 * renderer's frame uniform) and decode draws by constants the planner encodes them with: a field or
 * constant drifting on one side would draw items from garbage, or the wrong items.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { weslStructLayout } from '../../../../../tests/helpers/wesl/weslStructLayout';
import {
  CHROMATIN_EMPTY_KIND,
  CHROMATIN_ITEM_WORDS,
} from '../../../src/chromatin/data/chromatinCube.constants';
import {
  CHROMATIN_CORNERS,
  CHROMATIN_ENTRY_CHUNK_BITS,
  CHROMATIN_WHOLE_TILE_FIRST,
  CHROMATIN_WHOLE_TILE_ZERO,
} from '../../../src/chromatin/data/chromatinLod.constants';
import {
  CAMERA_NM_FLOATS,
  CHROMATIN_FRAME_BYTES,
  CHROMATIN_TILE_BYTES,
  CHUNK_COUNT_FLOATS,
  CLIP_FROM_TILE_FLOATS,
  EYE_FROM_TILE_FLOATS,
  FULL_DETAIL_NM_FLOATS,
  GROWTH_CAP_FLOATS,
  KINDS_FLOATS,
  MASK_FROM_TILE_FLOATS,
} from '../../../src/chromatin/data/chromatinUniforms.constants';

const read = (file: string) =>
  readFileSync(join(process.cwd(), 'src/services/gpu/shaders/eyeBench/chromatin', file), 'utf-8');
const offsets = (source: string, struct: string, space: 'uniform' | 'storage') => {
  const layout = weslStructLayout(source, struct, space);
  return {
    size: layout.size,
    floats: Object.fromEntries(layout.fields.map(({ name, offset }) => [name, offset / 4])),
  };
};

it('packs a tile record and the frame uniform where the structs declare them', () => {
  const io = read('io.wesl');
  expect(offsets(io, 'ChromatinTile', 'storage')).toEqual({
    size: CHROMATIN_TILE_BYTES,
    floats: {
      clipFromTile: CLIP_FROM_TILE_FLOATS,
      eyeFromTile: EYE_FROM_TILE_FLOATS,
      maskFromTile: MASK_FROM_TILE_FLOATS,
      cameraNm: CAMERA_NM_FLOATS,
    },
  });
  expect(offsets(io, 'ChromatinFrame', 'uniform')).toEqual({
    size: CHROMATIN_FRAME_BYTES,
    floats: {
      kinds: KINDS_FLOATS,
      chunkCount: CHUNK_COUNT_FLOATS,
      fullDetailNm: FULL_DETAIL_NM_FLOATS,
      growthCapLevels: GROWTH_CAP_FLOATS,
      pad: GROWTH_CAP_FLOATS + 1,
    },
  });
});

it('decodes draws and items with the constants the planner and the bake use', () => {
  const item = read('item.wesl');
  const constant = (name: string) =>
    Number(item.match(new RegExp(`const ${name}: u32 = (\\d+)u;`))?.[1]);
  expect({
    CORNERS: constant('CORNERS'),
    WHOLE_TILE_FIRST: constant('WHOLE_TILE_FIRST'),
    WHOLE_TILE_ZERO: constant('WHOLE_TILE_ZERO'),
    ENTRY_CHUNK_BITS: constant('ENTRY_CHUNK_BITS'),
    ITEM_WORDS: constant('ITEM_WORDS'),
    EMPTY_KIND: constant('EMPTY_KIND'),
  }).toEqual({
    CORNERS: CHROMATIN_CORNERS,
    WHOLE_TILE_FIRST: CHROMATIN_WHOLE_TILE_FIRST,
    WHOLE_TILE_ZERO: CHROMATIN_WHOLE_TILE_ZERO,
    ENTRY_CHUNK_BITS: CHROMATIN_ENTRY_CHUNK_BITS,
    ITEM_WORDS: CHROMATIN_ITEM_WORDS,
    EMPTY_KIND: CHROMATIN_EMPTY_KIND,
  });
});
