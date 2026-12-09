import { dot3 } from '../../../src/utils/math/dot3';
import type { SplatAxes } from './@types/SplatAxes';

/** `splatCutSq`'s bound in `lib/splatSilhouette.wesl` on the largest variance: tr(Σ⁴)^(1/4). */
export function largestVarianceBound(axes: SplatAxes): number {
  const list = [axes.right, axes.up, axes.forward];
  const covariance = list.map((a) => list.map((b) => dot3(a, b)));
  const squared = covariance.map((row) =>
    [0, 1, 2].map((j) => row.reduce((sum, entry, k) => sum + entry * covariance[k]![j]!, 0)),
  );
  return Math.sqrt(Math.sqrt(squared.flat().reduce((sum, entry) => sum + entry * entry, 0)));
}
