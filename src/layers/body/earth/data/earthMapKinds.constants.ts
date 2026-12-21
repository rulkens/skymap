import type { MapLayerRow } from '../../../../@types/rendering/resources/MapLayerRow';
import type { TextureKind } from '../../../../@types/data/TextureKind';

/**
 * Per-kind binding and 1x1 placeholder texel (one byte per channel of the kind's format).
 * Format is not a row: `bodyTextureFormat` picks it, so a placeholder cannot contradict the
 * real map. Total over `TextureKind`.
 */
export const EARTH_MAP_KINDS = {
  // Mid-blue, opaque.
  surface: { binding: 2, placeholder: [70, 110, 160, 255] },
  // roughness=1 (R), ocean mask=0 (G): matte, glint-free.
  material: { binding: 3, placeholder: [255, 0, 0, 255] },
  // Black: no emissive term.
  night: { binding: 4, placeholder: [0, 0, 0, 255] },
  // Flat tangent-space normal: RG=128 gives nxy=(0,0), nz=1.
  normal: { binding: 5, placeholder: [128, 128, 255, 255] },
  // No cloud: coverage 0 keeps the fragment's cloud shadow and night occlusion inert.
  clouds: { binding: 6, placeholder: [0] },
  // Byte 0 in every sector: the horizon at -3 deg, fully lit, the whole sky open.
  horizon: { binding: 7, placeholder: [0, 0, 0, 0] },
} as const satisfies Record<TextureKind, MapLayerRow>;
