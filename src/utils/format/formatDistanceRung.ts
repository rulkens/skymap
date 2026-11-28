/**
 * A distance-ladder rung as text, paired in the parsec family with the light-year value of the same
 * decade (pc↔ly … Gpc↔Gly): `100 Mpc / 326 Mly`. Parsecs serve the astronomer, light-years anchor
 * everyone else. The slash is deliberate: ` · ` already separates different facts (distance ·
 * velocity). Below a parsec a fraction of a light-year helps no one, so AU down to µm stand alone.
 */
import { PC_TO_LY } from '../../../packages/shared/src/utils/math/constants';
import type { DistanceRung } from '../../@types/utils/DistanceRung';
import { formatScalar } from './formatScalar';

export function formatDistanceRung({ value, unit, lyUnit }: DistanceRung): string {
  const own = `${formatScalar(value)} ${unit}`;
  return lyUnit === undefined ? own : `${own} / ${formatScalar(value * PC_TO_LY)} ${lyUnit}`;
}
