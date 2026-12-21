import type { ColumnSizes } from './ColumnSizes';
import type { GpuOf } from './GpuOf';
import type { ScratchSpec } from './ScratchSpec';

/** One capacity of a column pool: a typed array per column, each `capacity` records long. */
export type ScratchColumns<C extends ColumnSizes> = {
  readonly [K in keyof C]: GpuOf<ScratchSpec<C[K]>>;
};
