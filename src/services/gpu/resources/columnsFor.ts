import type { ColumnPool } from '../../../@types/rendering/resources/ColumnPool';
import type { ColumnSizes } from '../../../@types/rendering/resources/ColumnSizes';
import type { ScratchColumns } from '../../../@types/rendering/resources/ScratchColumns';
import { resourcesFor } from './resourcesFor';

/** The pool's columns holding at least `count` records, at the next power-of-two capacity (old contents are not carried over; none is freed, so a pool holds at most twice its largest batch). */
export function columnsFor<C extends ColumnSizes>(
  device: GPUDevice,
  pool: ColumnPool<C>,
  count: number,
): ScratchColumns<C> {
  let capacity = 16;
  while (capacity < count) capacity *= 2;
  return resourcesFor(device, pool, String(capacity), capacity) as unknown as ScratchColumns<C>;
}
