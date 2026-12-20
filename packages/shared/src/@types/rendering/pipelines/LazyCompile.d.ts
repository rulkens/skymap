/**
 * A compile started on first `get()`; `pending` while it runs, so the owner can vote `loading`.
 * Call `get()` in the frame planner, before the vote: first called in draw, the vote for that
 * frame has already gone and the render loop can sleep through the build.
 */
export type LazyCompile<T> = {
  /** The result, or null while pending, before the first call, or after a failure. Starts the build once. */
  get(): T | null;
  readonly pending: boolean;
};
