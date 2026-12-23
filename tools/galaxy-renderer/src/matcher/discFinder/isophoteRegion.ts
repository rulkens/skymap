import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';
import type { IsophoteRegion } from '../../../@types/matcher/IsophoteRegion';

/** The region above `level` holding `seed` (a pixel index), holes included by their moments. */
export function isophoteRegion(
  image: DiscFinderImage,
  level: number,
  seed: number,
): IsophoteRegion {
  const { width, height, data } = image;
  const seen = new Uint8Array(data.length);
  const stack = [seed];
  seen[seed] = 1;
  let n = 0;
  let edge = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  while (stack.length > 0) {
    const i = stack.pop()!;
    const x = i % width;
    const y = (i - x) / width;
    n++;
    sx += x;
    sy += y;
    sxx += x * x;
    syy += y * y;
    sxy += x * y;
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) edge++;
    const push = (j: number) => {
      if (!seen[j] && data[j]! >= level) {
        seen[j] = 1;
        stack.push(j);
      }
    };
    if (x > 0) push(i - 1);
    if (x < width - 1) push(i + 1);
    if (y > 0) push(i - width);
    if (y < height - 1) push(i + width);
  }
  const x = sx / n;
  const y = sy / n;
  const cxx = sxx / n - x * x + 1 / 12;
  const cyy = syy / n - y * y + 1 / 12;
  const cxy = sxy / n - x * y;
  const mean = (cxx + cyy) / 2;
  const spread = Math.hypot((cxx - cyy) / 2, cxy);
  const a = 2 * Math.sqrt(mean + spread);
  const b = 2 * Math.sqrt(Math.max(mean - spread, 1 / 12));
  return {
    x,
    y,
    a,
    q: b / a,
    pa: 0.5 * Math.atan2(2 * cxy, cxx - cyy),
    fill: n / (Math.PI * a * b),
    cropped: edge / (2 * (width + height)),
  };
}
