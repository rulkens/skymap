import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { EyeAssets } from './EyeAssets';
import type { EyeRenderer } from './EyeRenderer';

/** The eye's one asset slot and the renderer its commit builds. */
export type EyeSlot = {
  readonly slot: AssetSlot<EyeAssets, void>;
  /** Null until the slot has committed, and again after it is released. */
  readonly renderer: () => EyeRenderer | null;
};
