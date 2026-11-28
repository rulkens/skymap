import { expect, it } from 'vitest';
import { splitTriangles } from '../../../../../../src/layers/eye/globe/utils/mesh/splitTriangles';

it('keeps a triangle in the first half only when every corner passes', () => {
  // A quad across z = 0 (corners 0 and 1 above, 2 and 3 below) as two triangles, and one
  // triangle wholly above: only that one is first, so the quad is not split along its diagonal.
  const positions = new Float32Array([0, 0, 1, 1, 0, 1, 0, 0, -1, 1, 0, -1, 0, 1, 2]);
  const part = {
    positions,
    normals: new Float32Array(15),
    indices: new Uint32Array([0, 2, 1, 1, 2, 3, 0, 1, 4]),
  };
  const [above, rest] = splitTriangles(part, (_x, _y, z) => z > 0);
  expect([...above.indices]).toEqual([0, 1, 4]);
  expect([...rest.indices]).toEqual([0, 2, 1, 1, 2, 3]);
  expect(above.positions).toBe(positions);
});
