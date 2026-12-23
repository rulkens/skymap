import type { GalaxyArmCurve } from '../../../../../@types/galaxy/GalaxyArmCurve';

/** The arms without curve `id`. Its spurs stay, on their own: nothing drawn goes unasked. */
export function removeCurve(
  arms: readonly GalaxyArmCurve[],
  id: string,
): readonly GalaxyArmCurve[] {
  return arms
    .filter((curve) => curve.id !== id)
    .map((curve) => (curve.parent === id ? { ...curve, parent: null } : curve));
}
