import type { Keyed } from '../../../@types/rendering/resources/Keyed';
import type { ResourceSpecRecord } from '../../../@types/rendering/resources/ResourceSpecRecord';
import { destroyReachable } from '../destroyReachable';

/**
 * Frees every key `resourcesFor` has materialised and forgets them, so the next `resourcesFor`
 * makes fresh ones. The per-key teardown of a keyed set that is allocated on first need and
 * dropped when its feature goes off, without destroying the renderer around it.
 */
export function releaseKeyed<R extends ResourceSpecRecord>(keyedResources: Keyed<R>): void {
  destroyReachable(keyedResources.cache);
  keyedResources.cache.clear();
}
