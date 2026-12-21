import type { KeyedSpec } from '../../../@types/rendering/resources/KeyedSpec';
import type { ResourceSpecRecord } from '../../../@types/rendering/resources/ResourceSpecRecord';

/**
 * A record of resources per key, built on the key's first `resourcesFor` and freed by
 * `destroyRenderer`. Pick it over a single `texture` or `bufferSlot` when the same shape is needed
 * per body, catalog id or size, and only the visited keys should cost memory.
 */
export function keyed<R extends ResourceSpecRecord>(
  label: string,
  make: (key: string) => R,
): KeyedSpec<R> {
  return { kind: 'keyed', label, make };
}
