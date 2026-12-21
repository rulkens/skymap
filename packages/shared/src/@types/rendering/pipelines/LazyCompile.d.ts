/**
 * A compile started on first `get()`. The loop stays awake while any compile is in flight,
 * so call `get()` where the draw happens and skip the draw while it is null.
 */
export type LazyCompile<T> = {
  /** The result, or null while compiling, before the first call, or after a failure. Starts the build once. */
  get(): T | null;
};
