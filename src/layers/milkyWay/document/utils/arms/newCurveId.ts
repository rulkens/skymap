import type { GalaxyArmCurve } from '../../../../../@types/galaxy/GalaxyArmCurve';

/** The first `<kind>-<n>` no curve of the list has. */
export function newCurveId(
  arms: readonly GalaxyArmCurve[],
  kind: GalaxyArmCurve['kind'],
): string {
  let n = 1;
  while (arms.some((curve) => curve.id === `${kind}-${n}`)) n++;
  return `${kind}-${n}`;
}
