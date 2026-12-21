import type { MapLayerRow } from '../../../../@types/rendering/resources/MapLayerRow';
import type { MapLayerKind } from '../../../../@types/rendering/resources/MapLayerKind';

/**
 * Per-kind binding and 1x1 placeholder texel (one byte per channel of the kind's format;
 * `mapLayerFormat` picks it). A body with no `horizon` map binds the placeholder, which reads
 * fully lit (byte 0 = -3 deg, whole sky open). `normal` is LINEAR `rgba8unorm`: its RG channels
 * carry slope data, which an sRGB decode would corrupt; [128,128,255] decodes to (0,0,1), flat.
 * The ring strip is transparent, so a ringless body casts no ring shadow. Bindings 0 (uniform)
 * and 1 (sampler) are fixed.
 */
export const TEXTURED_BODY_MAP_KINDS = {
  surface: { binding: 2, placeholder: [128, 128, 128, 255] },
  ring: { binding: 3, placeholder: [0, 0, 0, 0] },
  normal: { binding: 4, placeholder: [128, 128, 255, 255] },
  horizon: { binding: 5, placeholder: [0, 0, 0, 0] },
} as const satisfies Partial<Record<MapLayerKind, MapLayerRow>>;
