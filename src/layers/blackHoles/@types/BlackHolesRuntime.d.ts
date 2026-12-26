import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { BlackHoleLensingRenderer } from '../lensing/@types/BlackHoleLensingRenderer';
import type { BodyGlintRenderer } from '../../../services/gpu/renderers/bodies/@types/BodyGlintRenderer';

/**
 * The blackHoles Layer's whole runtime: the lens renderer, the far-field
 * marker's glint renderer and the pick code. Non-null — `create` builds them before returning,
 * so the passes read them without a null check.
 */
export type BlackHolesRuntime = {
  readonly lensRenderer: BlackHoleLensingRenderer;
  readonly markerRenderer: BodyGlintRenderer;
  /** The deflection LUT, built off-thread; its commit fills `lensRenderer`'s LUT texture. */
  readonly lutSlot: AssetSlot<Float32Array, void>;
  /** The Layer's pick code; the marker stamp, caption and selection row all pack it. */
  readonly pickCode: number;
};
