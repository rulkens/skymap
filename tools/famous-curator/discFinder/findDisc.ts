import type { DiscFinderImage } from '../@types/discFinder/DiscFinderImage';
import type { DiscOutline } from '../@types/discFinder/DiscOutline';
import type { IsophoteRegion } from '../@types/discFinder/IsophoteRegion';
import { quantileOf } from '../../utils/math/quantileOf';
import { blurImage } from './blurImage';
import { DISC_NOISE_LEVEL, DISC_PEAK_LEVELS, DISC_RADIUS_GAIN } from './discFinder.constants';
import { findNucleus } from './findNucleus';
import { isophoteRegion } from './isophoteRegion';
import { radToDeg } from '../../../src/utils/math/radToDeg';

/** Centre, ellipse and outer radius from the faint isophotes of a star-cleaned, sky-free image. */
export function findDisc(image: DiscFinderImage, noise: number): DiscOutline {
  const { width, height } = image;
  const side = Math.max(width, height);
  const soft = blurImage(image, 0.012 * side);
  // Start from the brightest broad blob, preferring the middle: companions and halo stars lose.
  const broad = blurImage(image, 0.04 * side);
  let best = -1;
  let seed = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const d2 = ((x - width / 2) ** 2 + (y - height / 2) ** 2) / (0.35 * side) ** 2;
      const value = broad.data[y * width + x]! * Math.exp(-d2);
      if (value > best) {
        best = value;
        seed = y * width + x;
      }
    }
  const nucleus = findNucleus(image, seed % width, Math.floor(seed / width), 0.1 * side);
  const at = Math.round(nucleus[1]) * width + Math.round(nucleus[0]);
  const peak = soft.data[at]!;
  const region = (level: number): IsophoteRegion =>
    isophoteRegion(soft, level, soft.data[at]! >= level ? at : seed);
  // A level above the seed's own brightness has no region, so none may pass half of it.
  const ceiling = 0.5 * Math.max(peak, soft.data[seed]!);
  const faint = region(Math.min(ceiling, DISC_PEAK_LEVELS[0] * peak));
  const middle = region(Math.min(ceiling, DISC_PEAK_LEVELS[1] * peak));
  const floor = region(Math.min(ceiling, DISC_NOISE_LEVEL * noise));
  const all = [faint, middle, floor];
  let cos = 0;
  let sin = 0;
  for (const r of all) {
    cos += (1 - r.q) * Math.cos(2 * r.pa);
    sin += (1 - r.q) * Math.sin(2 * r.pa);
  }
  const axisRatio = quantileOf(
    all.map((r) => r.q),
    0.5,
  );
  const spread =
    Math.max(...all.map((r) => r.q)) -
    Math.min(...all.map((r) => r.q)) +
    Math.abs(Math.log(faint.a / floor.a)) / 3;
  const drift = Math.hypot(faint.x - nucleus[0], faint.y - nucleus[1]) / faint.a;
  const confidence =
    Math.max(0, 1 - 1.5 * spread - 2 * drift - 2 * faint.cropped) *
    Math.min(1, Math.min(...all.map((r) => r.fill)));
  return {
    disc: {
      centerPx: nucleus,
      radiusPx: DISC_RADIUS_GAIN * Math.sqrt(faint.a * floor.a),
      paDeg: ((radToDeg(0.5 * Math.atan2(sin, cos)) % 180) + 180) % 180,
      axisRatio,
    },
    outerCentre: [(faint.x + middle.x) / 2, (faint.y + middle.y) / 2],
    confidence,
  };
}
