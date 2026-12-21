import type { Keyed } from '../../../@types/rendering/resources/Keyed';
import type { ResourceSpecRecord } from '../../../@types/rendering/resources/ResourceSpecRecord';
import { destroyReachable } from '../destroyReachable';

/** Destroys the key's resources and forgets them, so the next `resourcesFor` makes them anew. A key never made is a no-op. */
export function releaseResources<R extends ResourceSpecRecord>(
  keyedResources: Keyed<R, never>,
  key: string,
): void {
  destroyReachable(keyedResources.cache.get(key));
  keyedResources.cache.delete(key);
}
