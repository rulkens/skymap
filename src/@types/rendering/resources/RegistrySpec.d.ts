/**
 * A keyed table of per-key GPU state, empty at create and filled by named functions (a catalog's
 * buffers per source, a body's bundle per body). `K` and `V` are phantom: they type the Map the
 * materialised value is. `destroyRenderer` frees every GPU object reachable through its values.
 */
export type RegistrySpec<K = unknown, V = unknown> = {
  readonly kind: 'registry';
  readonly label: string;
  readonly _types?: readonly [K, V];
};
