/**
 * starCatalogFetcher — `Fetcher<Octree, StarCatalogReq>` for every streamed `starCatalog`
 * row: one tier-less v2 octree index named from the row's `binBaseName` (the tier sizes the
 * chunk pool instead). A seeded catalog (`binBaseName` null) is built in code and has nothing
 * to fetch, so the guard below excludes it.
 */
import type { Fetcher } from '../../../../../packages/shared/src/@types/loading/Fetcher';
import type { StarCatalogReq } from '../@types/StarCatalogReq';
import type { Octree } from '../../../../@types/octree/Octree';
import { STAR_CATALOG_SOURCE_RECORD } from '../../sources/starCatalogSourceRecord';
import { octreeIndexPath } from '../../../../utils/octree/octreeIndexPath';
import { decodeOctreeIndex } from '../../../../data/octree/decodeOctreeIndex';
import { octreeFromIndex } from '../../../../utils/octree/octreeFromIndex';
import { starColumnsOf } from '../utils/starColumnsOf';
import {
  dataUrl,
  fetchWithProgress,
} from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import type { StarColumns } from '../@types/StarColumns';

export const starCatalogFetcher: Fetcher<Octree<StarColumns>, StarCatalogReq> = async (
  req,
  signal,
  onProgress,
) => {
  const entry = STAR_CATALOG_SOURCE_RECORD[req.source];
  if (entry.binBaseName === null) {
    throw new Error(`starCatalogFetcher: source ${req.source} is not a streamed star catalog`);
  }
  const buf = await fetchWithProgress(
    dataUrl(octreeIndexPath('star', entry.binBaseName)),
    signal,
    onProgress,
  );
  return octreeFromIndex(decodeOctreeIndex(buf), starColumnsOf);
};
