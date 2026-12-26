import type { Tier } from '../../../../../packages/shared/src/@types/data/Tier';

/** Jittered glow frames averaged after the view stops; at most the blue-noise mask's 16 slices. */
export const DUST_GLOW_SAMPLE_CAP_BY_TIER: Readonly<Record<Tier, number>> = {
  small: 8,
  medium: 16,
  large: 16,
};
