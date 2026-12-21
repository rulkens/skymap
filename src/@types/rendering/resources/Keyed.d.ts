import type { KeyedSpec } from './KeyedSpec';
import type { Materialized } from './Materialized';
import type { ResourceSpecRecord } from './ResourceSpecRecord';

/** A `KeyedSpec` on the GPU: the records materialised so far, empty at create. Only `resourcesFor` fills `cache`. */
export type Keyed<R extends ResourceSpecRecord = ResourceSpecRecord, A = void> = {
  readonly spec: KeyedSpec<R, A>;
  readonly cache: Map<string, Materialized<R>>;
};
