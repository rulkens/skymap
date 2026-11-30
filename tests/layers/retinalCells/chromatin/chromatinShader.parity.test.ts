/**
 * The chromatin's shaders read records the CPU packs by float offset (writeChromatinTile, the
 * renderer's frame uniform) and decode draws by constants the planner encodes them with: a field or
 * constant drifting on one side would draw items from garbage, or the wrong items.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { weslStructLayout } from '../../../helpers/wesl/weslStructLayout';
import {
  CHROMATIN_EMPTY_KIND,
  CHROMATIN_HAS_INCOMING,
  CHROMATIN_ITEM_WORDS,
  CHROMATIN_LINKER_BP_SHIFT,
  CHROMATIN_PREV_BITS,
} from '../../../../src/layers/retinalCells/chromatin/data/chromatinCube.constants';
import {
  CHROMATIN_CORNERS,
  CHROMATIN_ENTRY_CHUNK_BITS,
  CHROMATIN_MESH_FAR_NM,
  CHROMATIN_THIN_FADE_SHARE,
  CHROMATIN_TILE_UM,
  CHROMATIN_WHOLE_TILE_FIRST,
  CHROMATIN_WHOLE_TILE_ZERO,
} from '../../../../src/layers/retinalCells/chromatin/data/chromatinLod.constants';
import {
  NUCLEOSOME_CORE_RINGS,
  NUCLEOSOME_CORE_SIDES,
  NUCLEOSOME_LINKER_RINGS,
  NUCLEOSOME_TUBE_SIDES,
  NUCLEOSOME_WRAP_RINGS,
} from '../../../../src/layers/retinalCells/chromatin/data/nucleosomeMesh.constants';
import { nucleosomeMeshIndices } from '../../../../src/layers/retinalCells/chromatin/utils/nucleosomeMeshIndices';
import {
  CAMERA_NM_FLOATS,
  CHROMATIN_FRAME_BYTES,
  CHROMATIN_TILE_BYTES,
  CHUNK_COUNT_FLOATS,
  CLIP_FROM_TILE_FLOATS,
  DNA_ENDS_FLOATS,
  EMPTY_NM_FLOATS,
  EYE_FROM_TILE_FLOATS,
  FULL_DETAIL_NM_FLOATS,
  GROWTH_CAP_FLOATS,
  SEEN_DEPTH_NM_FLOATS,
  KINDS_FLOATS,
  MASK_FROM_TILE_FLOATS,
  REVEAL_FLOATS,
} from '../../../../src/layers/retinalCells/chromatin/data/chromatinUniforms.constants';

const read = (file: string) =>
  readFileSync(
    join(process.cwd(), 'src/services/gpu/shaders/retinalCells/chromatin', file),
    'utf-8',
  );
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
      emptyNm: EMPTY_NM_FLOATS,
    },
  });
  // The shader interpolates a tile's corners over the tile's side.
  expect(Number(read('vertex.wesl').match(/const TILE_NM: f32 = ([\d.]+);/)?.[1])).toBe(
    CHROMATIN_TILE_UM * 1000,
  );
  expect(offsets(io, 'ChromatinFrame', 'uniform')).toEqual({
    size: CHROMATIN_FRAME_BYTES,
    floats: {
      kinds: KINDS_FLOATS,
      chunkCount: CHUNK_COUNT_FLOATS,
      fullDetailNm: FULL_DETAIL_NM_FLOATS,
      growthCapLevels: GROWTH_CAP_FLOATS,
      seenDepthNm: SEEN_DEPTH_NM_FLOATS,
      reveal: REVEAL_FLOATS,
      entryNm: DNA_ENDS_FLOATS,
      entryDirection: DNA_ENDS_FLOATS + 4,
      exitNm: DNA_ENDS_FLOATS + 8,
      exitDirection: DNA_ENDS_FLOATS + 12,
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
    HAS_INCOMING: constant('HAS_INCOMING'),
    PREV_BITS: constant('PREV_BITS'),
    LINKER_BP_SHIFT: constant('LINKER_BP_SHIFT'),
  }).toEqual({
    HAS_INCOMING: CHROMATIN_HAS_INCOMING,
    PREV_BITS: CHROMATIN_PREV_BITS,
    LINKER_BP_SHIFT: CHROMATIN_LINKER_BP_SHIFT,
    CORNERS: CHROMATIN_CORNERS,
    WHOLE_TILE_FIRST: CHROMATIN_WHOLE_TILE_FIRST,
    WHOLE_TILE_ZERO: CHROMATIN_WHOLE_TILE_ZERO,
    ENTRY_CHUNK_BITS: CHROMATIN_ENTRY_CHUNK_BITS,
    ITEM_WORDS: CHROMATIN_ITEM_WORDS,
    EMPTY_KIND: CHROMATIN_EMPTY_KIND,
  });
  // The planner widens its kept share by the same fade, or it would skip items still drawn.
  expect(Number(item.match(/const FADE_SHARE: f32 = ([\d.]+);/)?.[1])).toBe(
    CHROMATIN_THIN_FADE_SHARE,
  );
});

// The planner hands the mesh draw the chunks within the mesh's far end, and the index template
// addresses the vertices the shader makes: a drift drops near nucleosomes or tears the mesh.
it('draws the nucleosome mesh over the distances and topology the CPU plans and indexes', () => {
  const source = read('vertex.wesl') + read('nucleosome.wesl');
  const constant = (name: string) =>
    Number(source.match(new RegExp(`const ${name}: (?:u32|f32) = ([\\d.]+)u?;`))?.[1]);
  expect(constant('DETAIL_FAR_NM')).toBe(CHROMATIN_MESH_FAR_NM);
  expect({
    LINKER_RINGS: constant('LINKER_RINGS'),
    WRAP_RINGS: constant('WRAP_RINGS'),
    TUBE_SIDES: constant('TUBE_SIDES'),
    CORE_RINGS: constant('CORE_RINGS'),
    CORE_SIDES: constant('CORE_SIDES'),
  }).toEqual({
    LINKER_RINGS: NUCLEOSOME_LINKER_RINGS,
    WRAP_RINGS: NUCLEOSOME_WRAP_RINGS,
    TUBE_SIDES: NUCLEOSOME_TUBE_SIDES,
    CORE_RINGS: NUCLEOSOME_CORE_RINGS,
    CORE_SIDES: NUCLEOSOME_CORE_SIDES,
  });
  // The tube's rings, the core's, then two caps of a ring and a pole.
  const vertices =
    (NUCLEOSOME_LINKER_RINGS + NUCLEOSOME_WRAP_RINGS + 2) * NUCLEOSOME_TUBE_SIDES +
    NUCLEOSOME_CORE_RINGS * NUCLEOSOME_CORE_SIDES +
    2;
  const indices = nucleosomeMeshIndices();
  expect(Math.max(...indices)).toBe(vertices - 1);
  expect(new Set(indices).size).toBe(vertices);
});
