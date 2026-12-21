import type { Keyed } from '../../../@types/rendering/resources/Keyed';
import type { LeafResourceSpecRecord } from '../../../@types/rendering/resources/LeafResourceSpecRecord';
import { destroyReachable } from '../destroyReachable';

/** Destroys the key's resources and forgets them, so the next `resourcesFor` makes them anew. A key never made is a no-op. */
export function releaseResources<R extends LeafResourceSpecRecord>(
  keyedResources: Keyed<R, never>,
  key: string,
): void {
  destroyReachable(keyedResources.cache.get(key));
  keyedResources.cache.delete(key);
}
