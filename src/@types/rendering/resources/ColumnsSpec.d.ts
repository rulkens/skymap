import type { ColumnSizes } from './ColumnSizes';
import type { KeyedSpec } from './KeyedSpec';
import type { ScratchSpec } from './ScratchSpec';

/** What `scratchColumns` returns: per capacity (the key), one scratch per column. */
export type ColumnsSpec<C extends ColumnSizes> = KeyedSpec<
  { readonly [K in keyof C]: ScratchSpec<C[K]> },
  number
>;
