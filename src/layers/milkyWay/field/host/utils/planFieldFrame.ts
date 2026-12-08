import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { FieldTargetId } from '../../@types/FieldTargetId';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { HiiSegment } from '../../starFormation/@types/HiiSegment';

import { findHiiSegment } from '../../starFormation/utils/findHiiSegment';
import { youngDiscFade } from './youngDiscFade';

/**
 * The only gating of field passes, over the targets the host was given (in
 * `FIELD_TARGET_IDS` order): the dust map and the field always encode, every
 * HII id iff its `hii:${id}` segment has components, and `young` only while
 * the young disc fade at `eye` is above 0. That fade rides the plan, so the
 * header of every view reads the value that gated the pass. Pure, so the
 * caller computes it once per frame and hands the same value to the encode
 * and the composite.
 */
export function planFieldFrame(
  segments: readonly HiiSegment[],
  targetIds: readonly FieldTargetId[],
  eye: Readonly<Vec3>,
  outerRadius: number,
  band: Parameters<typeof youngDiscFade>[2],
): FieldFramePlan {
  const fade = youngDiscFade(eye, outerRadius, band);
  const encodes = targetIds.filter(
    (id) =>
      id === 'dustMap' ||
      id === 'field' ||
      ((id !== 'young' || fade > 0) && findHiiSegment(segments, `hii:${id}`)),
  );
  return {
    encodes,
    composites: encodes.filter((id) => id !== 'dustMap'),
    youngDiscFade: fade,
  };
}
