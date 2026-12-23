import type { GalaxyArmCurve } from '../../../../../@types/galaxy/GalaxyArmCurve';
import type { GalaxyCurve } from '../../../../../@types/galaxy/GalaxyCurve';

/** `arm-1`, `spur-1`, `arm-2`, …: each kind counted on its own, in list order. */
export function nameCurves(curves: readonly GalaxyCurve[]): readonly GalaxyArmCurve[] {
  const counts: Partial<Record<GalaxyCurve['kind'], number>> = {};
  const ids = curves.map(({ kind }) => {
    const n = (counts[kind] ?? 0) + 1;
    counts[kind] = n;
    return `${kind}-${n}`;
  });
  return curves.map((curve, i) => ({
    ...curve,
    id: ids[i]!,
    parent: curve.parent === null ? null : ids[curve.parent]!,
    look: null,
  }));
}
