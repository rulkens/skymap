import type { PoolJob } from './PoolJob';

/** PoolSlot: a pool worker and the one job in flight on it. */
export type PoolSlot = { readonly worker: Worker; job: PoolJob | null };
