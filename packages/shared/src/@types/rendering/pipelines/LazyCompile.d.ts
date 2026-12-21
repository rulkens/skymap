/**
 * A compile started on first `get()`; `pending` while it runs. Where the owner has a frame
 * planner, call `get()` there and vote `loading` on `pending`, so shots and tours wait for it.
 */
export type LazyCompile<T> = {
  /** The result, or null while pending, before the first call, or after a failure. Starts the build once. */
  get(): T | null;
  readonly pending: boolean;
};
