import type { Tier } from '../../../../../packages/shared/src/@types/data/Tier';

/** March steps per ray for the extinction march; `small` halves them for phones. A starting point. */
export const DUST_MARCH_STEPS_BY_TIER: Readonly<Record<Tier, number>> = {
  small: 64,
  medium: 128,
  large: 128,
};
