import type { Keyed } from '../../../../../@types/rendering/resources/Keyed';
import type { Materialized } from '../../../../../@types/rendering/resources/Materialized';
import type { OrbitTrailColumnSpecs } from '../@types/OrbitTrailColumnSpecs';
import { ORBIT_TRAIL_INITIAL_TRAILS } from '../data/orbitTrailInitialTrails.constants';
import { resourcesFor } from '../../../resources/resourcesFor';

/** Columns with room for at least `rows` trails, at the next power-of-two capacity (never fewer than the initial one); a capacity is made once and kept, so a growing batch allocates O(log n) times. */
export function orbitTrailColumnsOf(
  device: GPUDevice,
  pool: Keyed<OrbitTrailColumnSpecs, number>,
  rows: number,
): Materialized<OrbitTrailColumnSpecs> {
  let capacity = ORBIT_TRAIL_INITIAL_TRAILS;
  while (capacity < rows) capacity *= 2;
  return resourcesFor(device, pool, String(capacity), capacity);
}
