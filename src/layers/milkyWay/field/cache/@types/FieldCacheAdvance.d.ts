import type { FieldCacheState } from './FieldCacheState';
import type { FieldCacheStep } from './FieldCacheStep';
import type { FieldCacheWake } from './FieldCacheWake';

/** One frame's verdict from `stepFieldCacheState`. */
export type FieldCacheAdvance = {
  readonly state: FieldCacheState;
  /** The one step to encode and submit this frame, before any view. */
  readonly build: FieldCacheStep | null;
  /** Every face is built (this frame's step included): the cached tiers resample. */
  readonly served: boolean;
  /** The cubes must be (re)allocated at `state.key.faceSizes` before `build`. */
  readonly reallocate: boolean;
  /** A render-on-demand caller keeps frames coming unless this is `none`. */
  readonly wake: FieldCacheWake;
};
