/**
 * CPU-side data a renderer's functions reuse (a uniform scratch, a cache derived from its GPU
 * contents), made once by `make` when the renderer is. Never an app fact: those live in the
 * store or an asset slot.
 */
export type ScratchSpec<T = unknown> = {
  readonly kind: 'scratch';
  readonly label: string;
  readonly make: () => T;
};
