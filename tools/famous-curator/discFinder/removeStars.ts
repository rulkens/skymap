import type { DiscFinderImage } from '../@types/discFinder/DiscFinderImage';
import {
  FINDER_STAR_CONTRAST,
  FINDER_STAR_NOISE,
  FINDER_STAR_RADIUS,
} from './discFinder.constants';
import { rankFilter } from '../../utils/image/rankFilter';

/** Point sources and knots replaced by the light under them; `knot` marks where. */
export function removeStars(
  image: DiscFinderImage,
  noise: number,
): { image: DiscFinderImage; knot: Uint8Array } {
  const { width, height, data } = image;
  const reach = Math.max(2, Math.round(Math.max(width, height) * FINDER_STAR_RADIUS));
  const opened = rankFilter(
    rankFilter(data, width, height, reach, Math.min),
    width,
    height,
    reach,
    Math.max,
  );
  const knot = new Uint8Array(data.length);
  const clean = Float32Array.from(data);
  for (let i = 0; i < data.length; i++) {
    const excess = data[i]! - opened[i]!;
    if (excess > FINDER_STAR_NOISE * noise && excess > FINDER_STAR_CONTRAST * opened[i]!) {
      knot[i] = 1;
      clean[i] = opened[i]!;
    }
  }
  return { image: { width, height, data: clean }, knot };
}
