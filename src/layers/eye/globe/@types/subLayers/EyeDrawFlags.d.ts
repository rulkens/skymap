import type { EyeSubLayerId } from './EyeSubLayerId';

/** What one eye draw includes; the renderer falls back to `EYE_SUB_LAYERS`' defaults. */
export type EyeDrawFlags = {
  readonly subLayers: Readonly<Record<EyeSubLayerId, boolean>>;
};
