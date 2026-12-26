import type { GalaxyPointRenderer } from '../@types/GalaxyPointRenderer';
import { galaxyCatalogCount } from './galaxyCatalogCount';

/** Points across every loaded catalog. */
export function totalGalaxyPoints(points: GalaxyPointRenderer): number {
  let total = 0;
  for (const entry of points.resources.uploaded.cache.values()) {
    if (entry.vertex.current) total += galaxyCatalogCount(entry.vertex.current);
  }
  return total;
}
