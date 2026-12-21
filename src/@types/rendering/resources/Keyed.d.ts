import type { KeyedSpec } from './KeyedSpec';
import type { Materialized } from './Materialized';
import type { LeafResourceSpecRecord } from './LeafResourceSpecRecord';

/** A `KeyedSpec` on the GPU: the records materialised so far, empty at create. Only `resourcesFor` fills `cache`. */
export type Keyed<R extends LeafResourceSpecRecord = LeafResourceSpecRecord, A = void> = {
  readonly spec: KeyedSpec<R, A>;
  /** The renderer's `<label>.<key>`; each entry's resources are named `<label>[<key>].<name>`. */
  readonly label: string;
  readonly cache: Map<string, Materialized<R>>;
};
