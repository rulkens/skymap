import { milkyWayModelMatrix } from './milkyWayModelMatrix';

// The placement never changes, so it is built once for every layer that draws the cloud.
const MODEL = milkyWayModelMatrix();

/**
 * The Milky Way cloud's world placement (fixed galactic orientation, scale and the Sgr A* centre
 * offset). The same array every call: upload it, never mutate it.
 */
export function milkyWayModelCached(): Float32Array {
  return MODEL;
}
