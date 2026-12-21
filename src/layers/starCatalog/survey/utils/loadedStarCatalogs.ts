import type { Octree } from '../../../../@types/octree/Octree';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import type { StarColumns } from '../@types/StarColumns';

/** The committed catalogs, each with the octree its GPU state was built from. */
export function* loadedStarCatalogs({
  resources,
}: Pick<StarCatalogRenderer, 'resources'>): IterableIterator<{
  source: StarCatalogId;
  octree: Octree<StarColumns>;
}> {
  for (const [source, entry] of resources.sources) {
    yield { source, octree: entry.octree };
  }
}
