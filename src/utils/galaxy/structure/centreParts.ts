import type { GalaxyOutline } from '../../../@types/galaxy/GalaxyOutline';
import { BAR_AXIS_RATIO } from '../../../data/galaxy/centreOutline.constants';

const ratio = ({ a, b }: GalaxyOutline): number => Math.min(a, b) / Math.max(a, b);

/**
 * Which of a centre's outlines is the bar and which the bulge, by shape alone: nothing stores the
 * kind. Two are always one of each, the more elongated the bar when both fall the same side.
 */
export function centreParts(centre: readonly GalaxyOutline[]): {
  bar?: GalaxyOutline;
  bulge?: GalaxyOutline;
} {
  const [long, round] = [...centre].sort((p, q) => ratio(p) - ratio(q));
  if (round) return { bar: long, bulge: round };
  if (!long) return {};
  return ratio(long) < BAR_AXIS_RATIO ? { bar: long } : { bulge: long };
}
