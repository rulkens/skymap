import { expect, it } from 'vitest';
import type { EyeSurface } from '../../../../../../src/layers/eye/globe/@types/geometry/EyeSurface';
import { muscleFarEndMm } from '../../../../../../src/layers/eye/globe/utils/mesh/muscleFarEndMm';

const part = (node: string, vertices: number): EyeSurface => ({
  node,
  material: 'extraocular muscle',
  positions: new Float32Array(3 * vertices),
  normals: new Float32Array(3 * vertices),
  uvs: null,
  occlusion: null,
  indices: new Uint32Array(0),
});

it('measures each muscle to its own far end, across the parts it is split into', () => {
  // Two muscles, each a tendon part and a belly part; mm along in each frame's first slot.
  const along = [0, 5, 10, 30, 0, 2, 4, 12];
  const frames = Float32Array.from(along.flatMap((mm) => [mm, 0, 0]));
  const farEnd = muscleFarEndMm([part('a', 2), part('a', 2), part('b', 1), part('b', 3)], frames);
  expect(Array.from(farEnd)).toEqual([30, 25, 20, 0, 12, 10, 8, 0]);
});
