import type { FieldCacheKey } from './FieldCacheKey';

export type FieldCacheState = {
  /** What the cubes hold or are being built for; null while none are allocated. */
  readonly key: FieldCacheKey | null;
  /** Steps done toward `key`; the step list's length means served, 0 means the cubes are stale. */
  readonly built: number;
  /** A key seen while the cubes were stale, waiting out the settle frames. */
  readonly candidate: FieldCacheKey | null;
  readonly stillFrames: number;
};
