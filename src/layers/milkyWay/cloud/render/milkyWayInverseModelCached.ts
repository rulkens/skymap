import { mat4 } from 'wgpu-matrix';
import { milkyWayModelCached } from './milkyWayModelCached';

const INVERSE = mat4.inverse(milkyWayModelCached()) as Float32Array;

/**
 * World to Milky Way model space, the inverse of `milkyWayModelCached`. The cloud's eye and the
 * field's camera both go through this one matrix, so the two frames cannot disagree. The same
 * array every call: never mutate it.
 */
export function milkyWayInverseModelCached(): Float32Array {
  return INVERSE;
}
