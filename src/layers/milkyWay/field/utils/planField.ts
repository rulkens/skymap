import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { FieldFramePlan } from '../@types/FieldFramePlan';
import type { FieldState } from '../stages/@types/FieldState';
import type { FieldTargetId } from '../@types/FieldTargetId';
import type { FieldHostTuning } from '../host/@types/FieldHostTuning';
import { planFieldFrame } from '../host/utils/planFieldFrame';

/** The frame's one plan, at the anchor view's eye, over the packed HII segments the stage rows uploaded. */
export function planField(
  state: FieldState,
  tuning: FieldHostTuning,
  targetIds: readonly FieldTargetId[],
  eye: Readonly<Vec3>,
): FieldFramePlan {
  const input = state.input?.value;
  if (!input) throw new Error('planField: the field has not synced yet');
  return planFieldFrame(
    state.model.hiiPack.get(input).segments,
    targetIds,
    eye,
    tuning.geometry.outerRadius,
    { gone: tuning.render.youngDiscFadeGone, full: tuning.render.youngDiscFadeFull },
  );
}
