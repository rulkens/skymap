import { describe, expect, it } from 'vitest';

import type { CubeFace } from '../../../../../../src/@types/rendering/CubeFace';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import { cubeFaceView } from '../../../../../../src/layers/milkyWay/field/cache/utils/cubeFaceView';

/** The WebGPU `texture_cube` lookup: which layer a direction selects, and its (sc, tc) over |major axis|. */
function cubeLookup([x, y, z]: Vec3): { face: CubeFace; sc: number; tc: number } {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const az = Math.abs(z);
  if (ax >= ay && ax >= az) {
    return x > 0 ? { face: 0, sc: -z / ax, tc: -y / ax } : { face: 1, sc: z / ax, tc: -y / ax };
  }
  if (ay >= az) {
    return y > 0 ? { face: 2, sc: x / ay, tc: z / ay } : { face: 3, sc: x / ay, tc: -z / ay };
  }
  return z > 0 ? { face: 4, sc: x / az, tc: -y / az } : { face: 5, sc: -x / az, tc: -y / az };
}

describe('cubeFaceView', () => {
  it('matches the WebGPU cube lookup on all six faces', () => {
    const faces: readonly CubeFace[] = [0, 1, 2, 3, 4, 5];
    const ndcs: ReadonlyArray<readonly [number, number]> = [
      [0, 0],
      [0.6, 0.25],
      [-0.9, 0.7],
      [0.3, -0.95],
    ];
    for (const face of faces) {
      const { right, up, fwd, frustum } = cubeFaceView(face, [1, 2, 3]);
      expect(frustum).toEqual({ tanLeft: -1, tanRight: 1, tanDown: -1, tanUp: 1 });
      for (const [x, y] of ndcs) {
        const ray: Vec3 = [
          right[0] * x + up[0] * y + fwd[0],
          right[1] * x + up[1] * y + fwd[1],
          right[2] * x + up[2] * y + fwd[2],
        ];
        const hit = cubeLookup(ray);
        expect(hit.face).toBe(face);
        expect(hit.sc).toBeCloseTo(x, 12);
        expect(hit.tc).toBeCloseTo(-y, 12);
      }
    }
  });
});
