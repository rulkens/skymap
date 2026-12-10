import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import { AGENT_SORT_BRICK } from './agentSortBrick.constant';

/** Bricks per axis, a partial brick at the high face counted whole. */
export function agentSortBricksPerAxis(dims: Vec3): Vec3 {
  return [
    Math.ceil(dims[0] / AGENT_SORT_BRICK[0]),
    Math.ceil(dims[1] / AGENT_SORT_BRICK[1]),
    Math.ceil(dims[2] / AGENT_SORT_BRICK[2]),
  ];
}
