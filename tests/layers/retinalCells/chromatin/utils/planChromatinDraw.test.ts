/**
 * planChromatinDraw culls by tile and chunk on the CPU and lets the shader thin the items it draws.
 * A planner that under-counts a chunk, or encodes a draw the shader decodes differently, drops items
 * the shader would show: holes that open and close as the camera moves. This decodes every planned
 * instance as item.wesl does and checks each item the shader keeps at its own distance, and that
 * lies within the seen depth, is drawn, from inside the chromatin, near it and far off; and that the
 * cut, the frustum and the seen depth drop whole tiles.
 */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { Vec4 } from '../../../../../packages/shared/src/@types/math/Vec4';
import type { ChromatinCube } from '../../../../../src/layers/retinalCells/chromatin/@types/ChromatinCube';
import type { ChromatinPlan } from '../../../../../src/layers/retinalCells/chromatin/@types/ChromatinPlan';
import type { ChromatinTiles } from '../../../../../src/layers/retinalCells/chromatin/@types/ChromatinTiles';
import type { NucleusMask } from '../../../../../src/layers/retinalCells/chromatin/@types/NucleusMask';
import {
  CHROMATIN_CORNERS,
  CHROMATIN_ENTRY_CHUNK_BITS,
  CHROMATIN_FULL_DETAIL_NM,
  CHROMATIN_SEEN_DEPTH_UM,
  CHROMATIN_THIN_FADE_SHARE,
  CHROMATIN_WHOLE_TILE_FIRST,
  CHROMATIN_WHOLE_TILE_ZERO,
} from '../../../../../src/layers/retinalCells/chromatin/data/chromatinLod.constants';
import { chromatinDepthTo } from '../../../../../src/layers/retinalCells/chromatin/utils/chromatinDepthTo';
import { chunksByOffset } from '../../../../../src/layers/retinalCells/chromatin/utils/chunksByOffset';
import { planChromatinDraw } from '../../../../../src/layers/retinalCells/chromatin/utils/planChromatinDraw';
import { properCubeRotations } from '../../../../../src/layers/retinalCells/chromatin/utils/properCubeRotations';

const ITEMS = 64;
const SIDE = 4;
const CHUNKS = SIDE ** 3;
const NO_CUT: Vec4 = [0, 0, 0, 0];
// Zero planes keep everything: no frustum.
const ALL = new Float32Array(24);
const TURNS = properCubeRotations();
const DEPTH_MARGIN_UM = 0.5;

// A cube of 4³ chunks 250 nm apart, each item at a seeded spot inside its chunk's box.
let seed = 7;
const random = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
const chunks = new Float32Array(CHUNKS * 8);
const itemNm: number[][] = [];
for (let c = 0; c < CHUNKS; c++) {
  const lo = [c % SIDE, Math.floor(c / SIDE) % SIDE, Math.floor(c / SIDE ** 2)].map(
    (n) => n * 250 - 500,
  );
  chunks.set(
    [lo[0]!, lo[1]!, lo[2]!, random(), lo[0]! + 250, lo[1]! + 250, lo[2]! + 250, 0],
    8 * c,
  );
  for (let r = 0; r < ITEMS; r++) itemNm.push(lo.map((v) => v + 250 * random()));
}
const CUBE: ChromatinCube = {
  cubeNm: 1000,
  chunkItems: ITEMS,
  chunkCount: CHUNKS,
  kinds: new Float32Array(16),
  dnaEnds: new Float32Array(16),
  chunks,
  items: new Uint32Array(0),
};
const ORDER = chunksByOffset(CUBE);
const SORTED = Float32Array.from(ORDER, (c) => chunks[8 * c + 3]!);
// A block of 6³ tiles, corners -3..2 µm, all chromatin.
const corners: number[] = [];
for (let k = -3; k < 3; k++)
  for (let j = -3; j < 3; j++) for (let i = -3; i < 3; i++) corners.push(i, j, k);
const TILES: ChromatinTiles = {
  corners: Int32Array.from(corners),
  turns: Uint8Array.from({ length: corners.length / 3 }, (_, t) => (t * 5) % 24),
};
const MASK: NucleusMask = {
  originUm: [-3, -3, -3],
  voxelUm: 0.25,
  dims: [24, 24, 24],
  data: new Uint8Array(24 ** 3).fill(255),
};

/** The items a plan draws, decoded as item.wesl does: "tile,chunk,rank". */
function drawn(plan: ChromatinPlan): Set<string> {
  const out = new Set<string>();
  for (const { baseVertex, firstInstance, instanceCount } of plan.draws) {
    const code = baseVertex / CHROMATIN_CORNERS;
    for (let instance = firstInstance; instance < firstInstance + instanceCount; instance++) {
      let slot: number;
      let chunk: number;
      let rank: number;
      if (code < CHROMATIN_WHOLE_TILE_FIRST) {
        const perChunk = 2 ** code;
        const entry = plan.entries[Math.floor(instance / perChunk)]!;
        slot = entry >>> CHROMATIN_ENTRY_CHUNK_BITS;
        chunk = entry & ((1 << CHROMATIN_ENTRY_CHUNK_BITS) - 1);
        rank = instance % perChunk;
      } else {
        const level = code - CHROMATIN_WHOLE_TILE_ZERO;
        const perTile = level >= 0 ? CHUNKS << level : Math.ceil(CHUNKS / 2 ** -level);
        slot = plan.entries[Math.floor(instance / perTile)]!;
        const within = instance % perTile;
        chunk = level >= 0 ? Math.floor(within / 2 ** level) : ORDER[within]!;
        rank = level >= 0 ? within % 2 ** level : 0;
      }
      out.add(`${plan.tileOfSlot[slot]},${chunk},${rank}`);
    }
  }
  return out;
}

const cellOf = (tile: number, chunk: number, rank: number): Vec3 => {
  const turn = TURNS[TILES.turns[tile]!]!;
  const p = itemNm[chunk * ITEMS + rank]!;
  return [0, 1, 2].map(
    (row) =>
      TILES.corners[3 * tile + row]! +
      0.5 +
      (turn[3 * row]! * p[0]! + turn[3 * row + 1]! * p[1]! + turn[3 * row + 2]! * p[2]!) / 1000,
  ) as Vec3;
};

/** Whether item.wesl keeps an item (its cover above zero) seen from `camera`. */
function shaderKeeps(cell: Vec3, chunk: number, rank: number, camera: Vec3): boolean {
  const ratio = Math.max(
    (Math.hypot(...cell.map((v, a) => v - camera[a]!)) * 1000) / CHROMATIN_FULL_DETAIL_NM,
    1,
  );
  const kept = ITEMS / ((1 - CHROMATIN_THIN_FADE_SHARE) * ratio ** 2);
  return kept - rank - chunks[8 * chunk + 3]! > 0;
}

const plan = (camera: Vec3, planes = ALL, cut = NO_CUT) =>
  planChromatinDraw(CUBE, SORTED, TILES, TURNS, MASK, camera, planes, cut);

describe('planChromatinDraw', () => {
  it.each([
    ['inside the chromatin', [0.3, -0.2, 0.1]],
    ['2.5 µm outside it', [0.2, 0.4, 5.5]],
    ['far off, where tiles draw whole and sparse', [1, -1, 30]],
  ] as const)('draws every item the shader keeps, %s', (_, at) => {
    const camera: Vec3 = [at[0], at[1], at[2]];
    const result = plan(camera);
    expect(result.tileOfSlot.length).toBeGreaterThan(0);
    const seen = drawn(result);
    let kept = 0;
    for (const tile of result.tileOfSlot) {
      for (let chunk = 0; chunk < CHUNKS; chunk++) {
        for (let rank = 0; rank < ITEMS; rank++) {
          const cell = cellOf(tile, chunk, rank);
          if (!shaderKeeps(cell, chunk, rank, camera)) continue;
          // Past the seen depth a chunk may be culled; the planner judges a chunk's depth from
          // its tile's sight line, so the bound keeps a margin.
          if (
            chromatinDepthTo(MASK, camera, cell, NO_CUT) >
            CHROMATIN_SEEN_DEPTH_UM - DEPTH_MARGIN_UM
          )
            continue;
          kept++;
          expect(seen.has(`${tile},${chunk},${rank}`)).toBe(true);
        }
      }
    }
    expect(kept).toBeGreaterThan(0);
  });

  it('never draws a tile wholly past the cut', () => {
    // Cuts away x > 0.5: tiles with corner x ≥ 1 are wholly past it, the one from 0 straddles it.
    const result = plan([0, 0, 8], ALL, [1, 0, 0, 0.5]);
    const xs = result.tileOfSlot.map((t) => TILES.corners[3 * t]!);
    expect(Math.max(...xs)).toBe(0);
  });

  it('never draws a tile behind more chromatin than the seen depth', () => {
    // From inside, the far corner tiles lie under about 4 µm of chromatin.
    const result = plan([0.5, 0.5, 0.5]);
    const corner =
      TILES.corners.findIndex(
        (_, i) =>
          i % 3 === 0 &&
          TILES.corners[i] === -3 &&
          TILES.corners[i + 1] === -3 &&
          TILES.corners[i + 2] === -3,
      ) / 3;
    expect(result.tileOfSlot).not.toContain(corner);
    expect(result.tileOfSlot.length).toBeLessThan(TILES.turns.length);
  });

  it('never draws a tile outside the frustum', () => {
    // One plane keeping only z ≤ -1.5 (inward normal -z): every tile with its box above it goes.
    const planes = new Float32Array(24);
    planes.set([0, 0, -1, -1.5 - 0.25 - Math.sqrt(3) / 2 - 0.01]);
    const result = plan([0, 0, -10], planes);
    for (const t of result.tileOfSlot) expect(TILES.corners[3 * t + 2]).toBe(-3);
  });
});
