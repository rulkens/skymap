import type { Tier } from '../../../../../packages/shared/src/@types/data/Tier';

// The pyramid's finest resident level: 1 is 4 pc (624³), 2 is 8 pc (312³). Medium and large share
// level 1 so a switch between them reloads nothing; L0 (2 pc) only streams in the detail region.
export const DUST_BASE_LEVEL_BY_TIER = {
  small: 2,
  medium: 1,
  large: 1,
} as const satisfies Record<Tier, 1 | 2>;
