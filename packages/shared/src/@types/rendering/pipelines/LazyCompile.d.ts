/** A compile started on first `get()`; `pending` while it runs, so the owner can vote `loading`. */
export type LazyCompile<T> = {
  /** The result, or null while pending, before the first call, or after a failure. Starts the build once. */
  get(): T | null;
  readonly pending: boolean;
};
