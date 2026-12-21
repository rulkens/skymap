import type { GpuOf } from './GpuOf';
import type { ResourceSpecRecord } from './ResourceSpecRecord';

/** A resource record with every spec replaced by its GPU object. */
export type Materialized<R extends ResourceSpecRecord> = {
  readonly [K in keyof R]: GpuOf<R[K]>;
};
