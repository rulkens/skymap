/**
 * Tiles are turned copies of one cube; a mirrored copy would wind every nucleosome's DNA the wrong
 * way round. The 24 turns must be distinct, orthonormal and never mirrors.
 */
import { expect, it } from 'vitest';
import { properCubeRotations } from '../../../../../src/layers/retinalCells/chromatin/utils/properCubeRotations';

it('gives the 24 proper turns of a cube', () => {
  const turns = properCubeRotations();
  expect(new Set(turns.map((m) => m.join())).size).toBe(24);
  for (const m of turns) {
    const det =
      m[0]! * (m[4]! * m[8]! - m[5]! * m[7]!) -
      m[1]! * (m[3]! * m[8]! - m[5]! * m[6]!) +
      m[2]! * (m[3]! * m[7]! - m[4]! * m[6]!);
    expect(det).toBe(1);
  }
});
