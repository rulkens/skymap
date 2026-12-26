import type { Vec3 } from '../../../shared/src/@types/math/Vec3';
import { DECAY_TILE } from './decayTile.constant';

/** Decay workgroups per axis; the kernel guards a partial tile at the high face. */
export function decayDispatch(dims: Vec3): Vec3 {
  return [
    Math.ceil(dims[0] / DECAY_TILE[0]),
    Math.ceil(dims[1] / DECAY_TILE[1]),
    Math.ceil(dims[2] / DECAY_TILE[2]),
  ];
}
