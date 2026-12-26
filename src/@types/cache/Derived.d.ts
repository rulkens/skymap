export type Derived<T, A = void> = {
  /**
   * The value for the CURRENT key (read off `arg`). Recomputes iff the key tuple moved since the
   * last call; a node cannot go stale, because its key is re-read on every read.
   */
  get(arg: A): T;
};
