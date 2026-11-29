/**
 * The mask decides which tiles exist and which items draw: a parity slip would fill the cytoplasm
 * or hollow the nucleus. A closed box with a smaller box inside as the nucleolus must come out as
 * the shell between them, and the tiles over it as the box's.
 */
import { expect, it } from 'vitest';
import type { EyeMeshPart } from '../../../../../src/@types/eye/EyeMeshPart';
import { buildNucleusMask } from '../../../../../src/layers/retinalCells/chromatin/utils/buildNucleusMask';
import { listChromatinTiles } from '../../../../../src/layers/retinalCells/chromatin/utils/listChromatinTiles';

/** An axis-aligned box as 12 outward triangles. */
function box(lo: number[], hi: number[]): EyeMeshPart {
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((c) => [
    c & 1 ? hi[0]! : lo[0]!,
    c & 2 ? hi[1]! : lo[1]!,
    c & 4 ? hi[2]! : lo[2]!,
  ]);
  // prettier-ignore
  const faces = [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5];
  return {
    positions: Float32Array.from(corners),
    normals: new Float32Array(corners.length),
    indices: Uint32Array.from(faces),
  };
}

it('marks the shell between the envelope and the nucleolus, and tiles the envelope', () => {
  // Bounds off the voxel lattice, so no ray grazes an edge.
  const mask = buildNucleusMask(
    box([-1.03, -1.03, -1.03], [1.03, 1.03, 2.03]),
    box([-0.43, -0.43, -0.43], [0.43, 0.43, 0.43]),
    0.1,
  );
  const { originUm: o, voxelUm: v, dims, data } = mask;
  data.forEach((value, at) => {
    const p = [
      at % dims[0],
      Math.floor(at / dims[0]) % dims[1],
      Math.floor(at / (dims[0] * dims[1])),
    ].map((n, a) => o[a]! + (n + 0.5) * v);
    const inEnvelope = p.every((x, a) => x > -1.03 && x < (a === 2 ? 2.03 : 1.03));
    const inNucleolus = p.every((x) => Math.abs(x) < 0.43);
    expect(value).toBe(inEnvelope && !inNucleolus ? 255 : 0);
  });
  // Inside centres run from -0.98 µm in steps of 0.1: they reach into the tiles from -1 to 1 across and -1 to 2 along z.
  expect(listChromatinTiles(mask, 1).turns.length).toBe(3 * 3 * 4);
});
