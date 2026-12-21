import type { PickSourceDraw } from '../@types/PickSourceDraw';
import type { GalaxyPointRenderer } from '../@types/GalaxyPointRenderer';
import { GALAXY_CATALOG_SOURCES } from '../../sources/galaxyCatalogSources';
import { galaxyCatalogCount } from './galaxyCatalogCount';

/** Every loaded source's GPU buffers in draw order, the narrow feed the pick draws from (a bind group is not portable across pipelines). */
export function loadedGalaxySources(points: GalaxyPointRenderer): PickSourceDraw[] {
  const out: PickSourceDraw[] = [];
  for (const source of GALAXY_CATALOG_SOURCES) {
    const entry = points.resources.uploaded.cache.get(source);
    const vertexBuffer = entry?.vertex.current;
    if (entry === undefined || !vertexBuffer) continue;
    out.push({
      source,
      vertexBuffer,
      count: galaxyCatalogCount(vertexBuffer),
      sourceBuffer: entry.source,
    });
  }
  return out;
}
