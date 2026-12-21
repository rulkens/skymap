import type { ResourceSpecRecord } from './ResourceSpecRecord';

/**
 * A resource record per key (per body, catalog id, cube size), made on the key's first
 * `resourcesFor`: a renderer that serves 26 bodies pays for the few the user visits, not all of
 * them at boot. Pick it over one `texture` or `bufferSlot` when the shape repeats per key;
 * materialises to a `Keyed` cache that `destroyRenderer` frees.
 */
export type KeyedSpec<R extends ResourceSpecRecord = ResourceSpecRecord> = {
  readonly kind: 'keyed';
  readonly label: string;
  readonly make: (key: string) => R;
};
