import type { GalaxyPointRenderer } from '../@types/GalaxyPointRenderer';

/** Points across every loaded catalog. */
export function totalGalaxyPoints(points: GalaxyPointRenderer): number {
  let total = 0;
  for (const entry of points.resources.uploaded.values()) total += entry.count;
  return total;
}
