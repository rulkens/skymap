/** The one-mitochondrion pick: its candidates are large pieces' centres, seen from any side; a
 * small piece is never one, however far out it lies. */
import { describe, expect, it } from 'vitest';
import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';
import { exampleAnchorsOf } from '../../../src/anatomy/utils/exampleAnchorsOf';
import { meshComponents } from '../../../../../src/utils/mesh/meshComponents';

const TETRAHEDRON = [0, 1, 2, 0, 1, 3, 1, 2, 3, 0, 2, 3];

/** Four large tetrahedra on the axes, and a lone triangle (fewer vertices, as the bake's small
 * pieces have) farther out than any of them. */
const part = (): CellRoleMesh => {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [x, y, z] of [
    [5, 0, 0],
    [-5, 0, 0],
    [0, 5, 0],
    [0, 0, 5],
  ] as const) {
    const base = positions.length / 3;
    positions.push(x + 1, y, z, x - 1, y + 1, z, x - 1, y - 1, z, x, y, z + 1);
    indices.push(...TETRAHEDRON.map((i) => i + base));
  }
  const base = positions.length / 3;
  positions.push(0.1, 0, -9, -0.1, 0.1, -9, -0.1, -0.1, -9);
  indices.push(base, base + 1, base + 2);
  const mesh = {
    positions: Float32Array.from(positions),
    normals: new Float32Array(positions.length),
    indices: Uint32Array.from(indices),
  };
  return { partId: 'mito', mesh, components: meshComponents(mesh.indices, positions.length / 3) };
};

describe('exampleAnchorsOf', () => {
  it('takes large pieces only, at their centres, seen from any side', () => {
    const anchors = exampleAnchorsOf(part());
    expect(anchors.length).toBe(4);
    for (const anchor of anchors) {
      expect(anchor.anySide).toBe(true);
      expect(anchor.radiusUm).toBeGreaterThan(0.5);
      expect(anchor.at[2]).toBeGreaterThan(-8);
    }
  });
});
