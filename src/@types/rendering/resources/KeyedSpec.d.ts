import type { LeafResourceSpecRecord } from './LeafResourceSpecRecord';

/**
 * A resource record per key (per body, catalog id, cube size), made on the key's first
 * `resourcesFor`: a renderer that serves 26 bodies pays for the few the user visits, not all of
 * them at boot. Pick it over one `texture` or a resizable buffer when the shape repeats per key;
 * materialises to a `Keyed` cache that `destroyRenderer` frees. `A` is what the record's shape
 * needs beyond the key (a texture's size): passed at the first `resourcesFor`, ignored after.
 */
export type KeyedSpec<R extends LeafResourceSpecRecord = LeafResourceSpecRecord, A = void> = {
  readonly kind: 'keyed';
  readonly make: (key: string, args: A) => R;
};
