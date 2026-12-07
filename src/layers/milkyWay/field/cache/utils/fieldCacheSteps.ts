import type { CubeFace } from '../../../../../@types/rendering/CubeFace';
import type { FieldCacheStep } from '../@types/FieldCacheStep';
import type { FieldCacheTier } from '../@types/FieldCacheTier';
import type { FieldTargetId } from '../../@types/FieldTargetId';
import type { FieldView } from '../../@types/FieldView';

import { FACE_FORWARD } from '../../../../../data/rendering/cubeFaceBases';
import { FIELD_CACHE_TIERS } from '../data/fieldCacheTiers';
import { dot3 } from '../../../../../utils/math/dot3';

const FACES: readonly CubeFace[] = [0, 1, 2, 3, 4, 5];

/**
 * fieldCacheSteps — a whole cube build as one step per frame. Face-major: the
 * scratch transmit holds one face's dust at a time, so a face's field and dig
 * steps must follow ALL its own dust steps with no other face's between. Faces
 * the views look at come first; a cached tier the frame does not encode (no
 * DIG components) has no steps. `spanEnds[tier]` cuts a face's pass of that
 * tier into spans of its instance list, one step each, in list order.
 */
export function fieldCacheSteps(
  encodes: readonly FieldTargetId[],
  views: readonly FieldView[],
  spanEnds: Readonly<Record<FieldCacheTier, readonly number[]>>,
): readonly FieldCacheStep[] {
  const tiers = FIELD_CACHE_TIERS.filter((tier) => encodes.includes(tier));
  const facing = (face: CubeFace): number =>
    Math.max(...views.map((view) => dot3(FACE_FORWARD[face]!, view.fwd)));
  return [...FACES]
    .sort((a, b) => facing(b) - facing(a))
    .flatMap((face) =>
      tiers.flatMap((tier) =>
        spanEnds[tier].map((to, i, ends) => ({ face, tier, span: { from: ends[i - 1] ?? 0, to } })),
      ),
    );
}
