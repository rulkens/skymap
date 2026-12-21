import type { PickSourceDraw } from '../@types/PickSourceDraw';
import type { GalaxyPointRenderer } from '../@types/GalaxyPointRenderer';
import { GALAXY_CATALOG_SOURCES } from '../../sources/galaxyCatalogSources';

/** Every loaded source's GPU buffers in draw order, the narrow feed the pick draws from (a bind group is not portable across pipelines). */
export function loadedGalaxySources(points: GalaxyPointRenderer): PickSourceDraw[] {
  const out: PickSourceDraw[] = [];
  for (const source of GALAXY_CATALOG_SOURCES) {
    const entry = points.resources.catalogs.get(source);
    if (entry === undefined) continue;
    out.push({
      source,
      vertexBuffer: entry.vertexBuffer,
      count: entry.count,
      sourceBuffer: entry.sourceBuffer,
    });
  }
  return out;
}
