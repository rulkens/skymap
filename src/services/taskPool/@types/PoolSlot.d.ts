import type { PoolJob } from './PoolJob';
/** PoolSlot: a pool seat, its worker (null once it died, until the next job) and the one job in flight. */
export type PoolSlot = { worker: Worker | null; job: PoolJob | null };
