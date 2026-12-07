import { VOLUME_BRICK_EDGE as E } from '../../../src/data/volume/volumeBrickEdge';
import type { DustBricks } from '../../@types/volumes/DustBricks';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** `DustBricks`' per-axis lookups for a stored box of `dims` voxels, cut into E³ bricks. */
export function dustAxisParts(dims: Readonly<Vec3>): Pick<DustBricks, 'brickPart' | 'offsetPart'> {
  const strides = [
    [1, 1],
    [Math.ceil(dims[0] / E), E],
    [Math.ceil(dims[0] / E) * Math.ceil(dims[1] / E), E * E],
  ] as const;
  const part = (pick: (v: number, a: number) => number) =>
    strides.map((_, a) => Int32Array.from({ length: dims[a]! }, (_, v) => pick(v, a))) as [
      Int32Array,
      Int32Array,
      Int32Array,
    ];
  return {
    brickPart: part((v, a) => Math.floor(v / E) * strides[a]![0]),
    offsetPart: part((v, a) => (v % E) * strides[a]![1]),
  };
}
