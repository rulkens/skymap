import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';
import { sampleBilinear } from '../structureTrace/grid/sampleBilinear';
import { blurImage } from './blurImage';

/**
 * The bright centre near `(x, y)`: the best peak within `reach`, then moved to where the light
 * around it is most symmetric under a half turn, which dust lanes disturb less than a peak.
 */
export function findNucleus(
  image: DiscFinderImage,
  x: number,
  y: number,
  reach: number,
): [number, number] {
  const { width, height } = image;
  const smooth = blurImage(image, Math.max(1, reach * 0.08));
  let best = -1;
  let px = x;
  let py = y;
  for (let j = Math.max(0, Math.floor(y - reach)); j <= Math.min(height - 1, y + reach); j++)
    for (let i = Math.max(0, Math.floor(x - reach)); i <= Math.min(width - 1, x + reach); i++) {
      const d2 = ((i - x) ** 2 + (j - y) ** 2) / reach ** 2;
      if (d2 > 1) continue;
      const score = smooth.data[j * width + i]! * Math.exp(-2 * d2);
      if (score > best) {
        best = score;
        px = i;
        py = j;
      }
    }
  const window = Math.max(4, reach * 0.3);
  const asymmetry = (cx: number, cy: number): number => {
    let difference = 0;
    let sum = 0;
    for (let ring = 1; ring <= 6; ring++)
      for (let k = 0; k < 12; k++) {
        const r = (ring / 6) * window;
        const t = (k * Math.PI) / 12;
        const dx = r * Math.cos(t);
        const dy = r * Math.sin(t);
        const one = sampleBilinear(smooth.data, width, height, cx + dx, cy + dy);
        const other = sampleBilinear(smooth.data, width, height, cx - dx, cy - dy);
        difference += Math.abs(one - other);
        sum += one + other;
      }
    return difference / (sum || 1);
  };
  let cost = asymmetry(px, py);
  for (let step = window / 4; step > 0.4; step /= 2)
    for (let moved = true; moved; ) {
      moved = false;
      for (const [dx, dy] of [
        [step, 0],
        [-step, 0],
        [0, step],
        [0, -step],
      ] as const) {
        const next = asymmetry(px + dx, py + dy);
        if (next < cost - 1e-4 && Math.hypot(px + dx - x, py + dy - y) < reach) {
          cost = next;
          px += dx;
          py += dy;
          moved = true;
        }
      }
    }
  return [px, py];
}
