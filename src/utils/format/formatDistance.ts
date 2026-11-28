/**
 * An Mpc distance as text on the distance ladder. The scale bar formats its rounded rung through
 * the same `formatDistanceRung`, so its legend and the InfoCard never drift.
 */
import { distanceRung } from './distanceRung';
import { formatDistanceRung } from './formatDistanceRung';

export function formatDistance(mpc: number): string {
  return formatDistanceRung(distanceRung(mpc));
}
