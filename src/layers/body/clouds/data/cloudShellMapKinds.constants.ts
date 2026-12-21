import type { MapLayerRow } from '../../../../@types/rendering/resources/MapLayerRow';

/** The shell's one map: grey coverage, zero until it lands, so the shell draws nothing rather than a solid ball. */
export const CLOUD_SHELL_MAP_KINDS = {
  clouds: { binding: 2, placeholder: [0] },
} as const satisfies Record<string, MapLayerRow>;
