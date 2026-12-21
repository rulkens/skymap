import type { ColumnSizes } from '../../../@types/rendering/resources/ColumnSizes';
import type { ColumnsSpec } from '../../../@types/rendering/resources/ColumnsSpec';
import { keyed } from './keyed';
import { scratch } from './scratch';

function scaled(size: ColumnSizes[string], capacity: number): ColumnSizes[string] {
  if ('floats' in size) return { floats: size.floats * capacity };
  if ('u32s' in size) return { u32s: size.u32s * capacity };
  if ('f64s' in size) return { f64s: size.f64s * capacity };
  return { bytes: size.bytes * capacity };
}

/**
 * The CPU columns a draw hands `writeVertices` when the record count is data-driven: one typed
 * array per field, built per capacity on first use (`columnsFor` picks it), so a steady frame
 * allocates nothing. For a fixed count, plain `scratch` resources do the job.
 */
export function scratchColumns<const C extends ColumnSizes>(perRecord: C): ColumnsSpec<C> {
  return keyed((_key, capacity: number) =>
    Object.fromEntries(
      Object.entries(perRecord).map(([name, size]) => [name, scratch(scaled(size, capacity))]),
    ),
  ) as ColumnsSpec<C>;
}
