import type { MapLayerRow } from '../../../../@types/rendering/resources/MapLayerRow';

/** Transparent until the strip lands, so the ring draws nothing rather than a solid disc. */
export const RING_MAP_KINDS = {
  ring: { binding: 2, placeholder: [0, 0, 0, 0] },
} as const satisfies Record<string, MapLayerRow>;
