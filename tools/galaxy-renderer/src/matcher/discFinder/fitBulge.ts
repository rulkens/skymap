import type { BulgeFit } from '../../../@types/matcher/BulgeFit';
import type { DiscRing } from '../../../@types/matcher/DiscRing';

const INDICES = [1, 1.5, 2, 2.5, 3, 4];

/** Least squares of relative errors over a grid of shapes; the two brightnesses are linear. */
export function fitBulge(rings: readonly DiscRing[]): BulgeFit {
  const peak = rings[0]!.median || 1;
  const floor = 0.02 * peak;
  let best = { error: Infinity, re: 0.1, n: 2, h: 0.3, ie: 0, id: 0 };
  for (const n of INDICES) {
    const bn = 2 * n - 0.324;
    for (let re = 0.025; re < 0.55; re *= 1.25)
      for (let h = 0.12; h < 1.3; h *= 1.2) {
        let bb = 0;
        let dd = 0;
        let bd = 0;
        let by = 0;
        let dy = 0;
        const rows = rings.map(({ radius, median }) => {
          const weight = 1 / (median + floor);
          const b = weight * Math.exp(-bn * ((radius / re) ** (1 / n) - 1));
          const d = weight * Math.exp(-radius / h);
          const y = weight * median;
          bb += b * b;
          dd += d * d;
          bd += b * d;
          by += b * y;
          dy += d * y;
          return [b, d, y] as const;
        });
        const det = bb * dd - bd * bd;
        let ie = det > 0 ? (by * dd - dy * bd) / det : 0;
        let id = det > 0 ? (dy * bb - by * bd) / det : 0;
        if (ie < 0) [ie, id] = [0, dy / dd];
        if (id < 0) [ie, id] = [by / bb, 0];
        let error = 0;
        for (const [b, d, y] of rows) error += (ie * b + id * d - y) ** 2;
        if (error < best.error) best = { error, re, n, h, ie, id };
      }
  }
  const { re, n, h, ie, id } = best;
  const bulgeAt = (r: number) => ie * Math.exp(-(2 * n - 0.324) * ((r / re) ** (1 / n) - 1));
  let bulgeLight = 0;
  let discLight = 0;
  let radius = 0;
  for (let r = 0.005; r <= 1; r += 0.005) {
    bulgeLight += bulgeAt(r) * r;
    discLight += id * Math.exp(-r / h) * r;
    if (radius === 0 && bulgeAt(r) < id * Math.exp(-r / h)) radius = r;
  }
  return {
    radius: Math.min(radius || 2 * re, 2 * re),
    re,
    n,
    scaleLength: h,
    share: bulgeLight / (bulgeLight + discLight || 1),
  };
}
