import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { FieldTargetId } from '../../@types/FieldTargetId';
import type { HiiSegment } from '../../starFormation/@types/HiiSegment';

import { FIELD_CACHE_TIERS } from '../../cache/data/fieldCacheTiers';
import { findHiiSegment } from '../../starFormation/utils/findHiiSegment';

/**
 * The only gating of field passes, over the targets the host was given (in
 * `FIELD_TARGET_IDS` order): the dust map and the field always encode, every
 * HII id iff its `hii:${id}` segment has components, and `young` only while
 * `youngFade` (`youngDiscFade` at the frame's eye) is above 0. `served` is the
 * direction cache's verdict for the frame: the cached tiers among the encodes
 * are then filled from it, and lead `encodes`, because the host resamples them
 * before any splat (a timing span that closes on the last id then closes on
 * the last pass). Pure, so the caller computes it once per frame and hands
 * the same value to the encode and the composite.
 */
export function planFieldFrame(
  segments: readonly HiiSegment[],
  targetIds: readonly FieldTargetId[],
  youngFade: number,
  served: boolean,
): FieldFramePlan {
  const drawn = targetIds.filter(
    (id) =>
      id === 'dustMap' ||
      id === 'field' ||
      ((id !== 'young' || youngFade > 0) && findHiiSegment(segments, `hii:${id}`)),
  );
  const fromCache = served ? FIELD_CACHE_TIERS.filter((tier) => drawn.includes(tier)) : [];
  return {
    encodes: [...fromCache, ...drawn.filter((id) => !fromCache.some((tier) => tier === id))],
    composites: drawn.filter((id) => id !== 'dustMap'),
    fromCache,
  };
}
