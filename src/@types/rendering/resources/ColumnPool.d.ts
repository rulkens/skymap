import type { ColumnSizes } from './ColumnSizes';
import type { Keyed } from './Keyed';
import type { ScratchSpec } from './ScratchSpec';

/** The materialised `scratchColumns`: capacities (the key) built so far, each a set of columns. */
export type ColumnPool<C extends ColumnSizes> = Keyed<
  { readonly [K in keyof C]: ScratchSpec<C[K]> },
  number
>;
