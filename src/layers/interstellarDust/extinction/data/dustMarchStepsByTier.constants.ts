import type { Tier } from '../../../../../packages/shared/src/@types/data/Tier';

/** March steps per ray, the glow's and the extinction's; the extinction march takes them on a chord
 *  as long as the support radius and fewer on a shorter one. `small` halves them for phones. */
export const DUST_MARCH_STEPS_BY_TIER: Readonly<Record<Tier, number>> = {
  small: 64,
  medium: 128,
  large: 128,
};
