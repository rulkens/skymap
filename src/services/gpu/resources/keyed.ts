import type { KeyedSpec } from '../../../@types/rendering/resources/KeyedSpec';
import type { LeafResourceSpecRecord } from '../../../@types/rendering/resources/LeafResourceSpecRecord';

/**
 * A record of resources per key, built on the key's first `resourcesFor` and freed by
 * `destroyRenderer`. Pick it over a single `texture` or a resizable buffer when the same shape is needed
 * per body, catalog id or size, and only the visited keys should cost memory. When the shape
 * needs more than the key (a size, an asset), `make` takes it as `args`, given to `resourcesFor`.
 */
export function keyed<R extends LeafResourceSpecRecord, A = void>(
  make: (key: string, args: A) => R,
): KeyedSpec<R, A> {
  return { kind: 'keyed', make };
}
