import type { HiiTier } from '../../starFormation/@types/HiiTier';

/** One HII splat: which target it draws (which also picks its pipeline and bind group) and its span of `hiiComps`. */
export type HiiSplatDraw = {
  readonly id: HiiTier | 'extras';
  readonly first: number;
  readonly count: number;
};
