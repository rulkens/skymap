import type { KeyedSpec } from './KeyedSpec';
import type { LeafResourceSpec } from './LeafResourceSpec';
import type { LeafResourceSpecRecord } from './LeafResourceSpecRecord';

/** Every GPU resource a renderer can declare. Closed: a new kind needs a materialiser and a `GpuOf` row. */
export type ResourceSpec = LeafResourceSpec | KeyedSpec<LeafResourceSpecRecord, never>;
