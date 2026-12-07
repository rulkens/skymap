import type { CubeFace } from '../../../../../@types/rendering/CubeFace';
import type { FieldCacheStep } from '../@types/FieldCacheStep';
import type { FieldTargetId } from '../../@types/FieldTargetId';
import type { FieldView } from '../../@types/FieldView';

import { FACE_FORWARD } from '../../../../../data/rendering/cubeFaceBases';
import { FIELD_CACHE_TIERS } from '../data/fieldCacheTiers';
import { dot3 } from '../../../../../utils/math/dot3';

const FACES: readonly CubeFace[] = [0, 1, 2, 3, 4, 5];

/**
 * fieldCacheSteps — a whole cube build as one step per frame. Face-major: the
 * scratch transmit holds one face's dust at a time, so a face's field and dig
 * steps must follow its own dust step with no other face's between. Faces the
 * views look at come first; a cached tier the frame does not encode (no DIG
 * components) has no steps.
 */
export function fieldCacheSteps(
  encodes: readonly FieldTargetId[],
  views: readonly FieldView[],
): readonly FieldCacheStep[] {
  const tiers = FIELD_CACHE_TIERS.filter((tier) => encodes.includes(tier));
  const facing = (face: CubeFace): number =>
    Math.max(...views.map((view) => dot3(FACE_FORWARD[face]!, view.fwd)));
  return [...FACES]
    .sort((a, b) => facing(b) - facing(a))
    .flatMap((face) => tiers.map((tier) => ({ face, tier })));
}
