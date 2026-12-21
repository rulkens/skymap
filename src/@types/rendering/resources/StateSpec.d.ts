/**
 * Plain state a renderer owns beside its GPU objects: a lazy per-key cache, a scratch array, a
 * mutable size. `init` runs once per renderer; GPU objects reachable from the value are freed by
 * `destroyRenderer`. App facts do not belong here.
 */
export type StateSpec<T = unknown> = {
  readonly kind: 'state';
  readonly label: string;
  readonly init: () => T;
};
