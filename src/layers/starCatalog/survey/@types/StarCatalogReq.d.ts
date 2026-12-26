import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { Tier } from '../../../../../packages/shared/src/@types/data/Tier';

/**
 * Request shape for `starCatalogFetcher`: which star-catalog source, and at
 * which tier. Carries `source` because one fetcher serves EVERY `starCatalog`
 * row of the registry: the `source` dimension is what lets a future famous-star catalog reuse
 * the same fetcher unchanged. `tier` sizes the chunk pool.
 */
export type StarCatalogReq = { readonly source: StarCatalogId; readonly tier: Tier };
