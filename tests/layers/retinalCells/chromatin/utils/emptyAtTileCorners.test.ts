/**
 * The haze takes an item's depth in chromatin as its distance less the empty stretch the shader
 * interpolates from its tile's corners: two tiles giving a shared corner different values, or
 * listing corners in another order than the shader reads, put a step in the haze at the face.
 */
import { expect, it } from 'vitest';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { Vec4 } from '../../../../../packages/shared/src/@types/math/Vec4';
import type { NucleusMask } from '../../../../../src/layers/retinalCells/chromatin/@types/NucleusMask';
import { chromatinDepthTo } from '../../../../../src/layers/retinalCells/chromatin/utils/chromatinDepthTo';
import { emptyAtTileCorners } from '../../../../../src/layers/retinalCells/chromatin/utils/emptyAtTileCorners';
import { properCubeRotations } from '../../../../../src/layers/retinalCells/chromatin/utils/properCubeRotations';

const MASK: NucleusMask = {
  originUm: [-3, -3, -3],
  voxelUm: 0.25,
  dims: [24, 24, 24],
  data: new Uint8Array(24 ** 3).fill(255),
};
// The camera stands in the cut-away part, so the empty stretch varies from corner to corner.
const CUT: Vec4 = [1, 0, 0, 0.3];
const CAMERA: Vec3 = [2.2, 0.3, -0.4];
const TURNS = properCubeRotations();

/** Each corner's cell point, in the order emptyAtTileCorners lists them (x fastest). */
const cornerPoints = (centre: Vec3, turn: readonly number[]): string[] =>
  Array.from({ length: 8 }, (_, corner) => {
    const local = [corner & 1, (corner >> 1) & 1, corner >> 2].map((bit) => bit - 0.5);
    return [0, 1, 2]
      .map(
        (row) => centre[row]! + [0, 1, 2].reduce((s, j) => s + turn[3 * row + j]! * local[j]!, 0),
      )
      .join(',');
  });

it('gives a corner shared by two differently turned tiles the same value', () => {
  const a: Vec3 = [0.5, 0.5, 0.5];
  const b: Vec3 = [-0.5, 0.5, 0.5];
  const valueAt = new Map<string, number>();
  cornerPoints(a, TURNS[5]!).forEach((key, corner) =>
    valueAt.set(key, emptyAtTileCorners(MASK, CAMERA, CUT, a, TURNS[5]!, 1)[corner]!),
  );
  let shared = 0;
  const fromB = emptyAtTileCorners(MASK, CAMERA, CUT, b, TURNS[11]!, 1);
  cornerPoints(b, TURNS[11]!).forEach((key, corner) => {
    if (!valueAt.has(key)) return;
    shared++;
    expect(fromB[corner]).toBe(valueAt.get(key));
  });
  expect(shared).toBe(4);
});

it('lists the corners x fastest, then y, then z, in the tile frame', () => {
  const centre: Vec3 = [0.5, -0.5, 0.5];
  const corners = emptyAtTileCorners(MASK, CAMERA, CUT, centre, TURNS[0]!, 1);
  // Corner 1 is the +x, −y, −z corner of an unturned tile.
  const point: Vec3 = [1, -1, 0];
  const reach = Math.hypot(...point.map((v, a) => v - CAMERA[a]!));
  expect(corners[1]).toBeCloseTo(reach - chromatinDepthTo(MASK, CAMERA, point, CUT), 12);
  expect(new Set(corners).size).toBeGreaterThan(1);
});
