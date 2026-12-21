import type { FloatScratchRecord } from '../../../@types/rendering/resources/FloatScratchRecord';
import type { Keyed } from '../../../@types/rendering/resources/Keyed';
import { resourcesFor } from './resourcesFor';

/** A scratch of at least `floats` from `pool`, at the next power-of-two capacity (the old contents are not carried over). */
export function scratchFloats(
  device: GPUDevice,
  pool: Keyed<FloatScratchRecord, number>,
  floats: number,
): Float32Array {
  let capacity = 64;
  while (capacity < floats) capacity *= 2;
  return resourcesFor(device, pool, String(capacity), capacity).words;
}
