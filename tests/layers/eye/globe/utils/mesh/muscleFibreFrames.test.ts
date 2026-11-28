import { expect, it } from 'vitest';
import type { EyeSurface } from '../../../../../../src/layers/eye/globe/@types/geometry/EyeSurface';
import { muscleFibreFrames } from '../../../../../../src/layers/eye/globe/utils/mesh/muscleFibreFrames';

const LENGTH_MM = 40;
const RING = 8;
const RADIUS_MM = 2;

// A straight tube down -z whose u is NOT proportional to length (u = s²), split at u = 0.25.
function tube(node: string, material: string, uFrom: number, uTo: number): EyeSurface {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let step = 0; step <= 10; step++) {
    const u = uFrom + ((uTo - uFrom) * step) / 10;
    for (let around = 0; around < RING; around++) {
      const angle = (2 * Math.PI * around) / RING;
      positions.push(
        RADIUS_MM * Math.cos(angle),
        RADIUS_MM * Math.sin(angle),
        -LENGTH_MM * Math.sqrt(u),
      );
      uvs.push(u, around / RING);
    }
  }
  return {
    node,
    material,
    positions: Float32Array.from(positions),
    normals: new Float32Array(positions.length),
    uvs: Float32Array.from(uvs),
    occlusion: null,
    indices: new Uint32Array(0),
  };
}

it('turns u into mm along the centreline and measures from the belly–tendon junction', () => {
  const frames = muscleFibreFrames(
    [tube('m', 'extraocular tendon', 0, 0.25), tube('m', 'extraocular muscle', 0.25, 1)],
    'extraocular muscle',
  );
  const vertex = (surface: number, step: number) =>
    frames.subarray((surface * 11 + step) * RING * 3);
  // Insertion: 0 mm along, 20 mm short of the junction (sqrt(0.25) · 40).
  expect(vertex(0, 0)[0]).toBeCloseTo(0, 0);
  expect(vertex(0, 0)[1]).toBeCloseTo(-20, 0);
  // The belly's far end: the whole 40 mm along, 20 mm past the junction.
  expect(vertex(1, 10)[0]).toBeCloseTo(LENGTH_MM, 0);
  expect(vertex(1, 10)[1]).toBeCloseTo(20, 0);
  expect(vertex(1, 10)[2]).toBe(0);
});
