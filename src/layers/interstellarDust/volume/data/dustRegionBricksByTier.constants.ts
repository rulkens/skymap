import type { Tier } from '../../../../../packages/shared/src/@types/data/Tier';

// Bricks per axis of the detail region (K). Small and medium share K so a switch between them keeps
// the region and its bricks.
export const DUST_REGION_BRICKS_BY_TIER = {
  small: 5,
  medium: 5,
  large: 8,
} as const satisfies Record<Tier, number>;
