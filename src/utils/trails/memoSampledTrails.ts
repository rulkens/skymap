import type { SampledTrail } from '../../@types/rendering/sampledTrailRenderer/SampledTrail';
import type { SceneBodyId } from '../../@types/scene/SceneBodyId';
import { trajectoryRegistry } from '../../services/bodies/trajectoryRegistry';
import { buildSampledTrails } from './buildSampledTrails';

let memo: { readonly version: number; readonly trails: readonly SampledTrail[] } | null = null;

/**
 * The trails of `ids`, rebuilt only when the track-store `version` moves, so the array's identity
 * is what `uploadTrailGeometry` keys its upload on. The ids are fixed for a session.
 */
export function memoSampledTrails(
  version: number,
  ids: readonly SceneBodyId[],
): readonly SampledTrail[] {
  if (memo?.version !== version)
    memo = {
      version,
      trails: buildSampledTrails(
        ids.flatMap((id) => trajectoryRegistry.get(id) ?? []),
        ids,
      ),
    };
  return memo.trails;
}
