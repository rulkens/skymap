import type { Octree } from '../../../../@types/octree/Octree';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { StarColumns } from '../@types/StarColumns';
import type { StarSurveyLedger } from '../@types/StarSurveyLedger';

/** The committed catalogs, each with the octree its GPU state was built from. */
export function* loadedStarCatalogs(surveys: StarSurveyLedger): IterableIterator<{
  source: StarCatalogId;
  octree: Octree<StarColumns>;
}> {
  for (const [source, { octree }] of surveys) yield { source, octree };
}
