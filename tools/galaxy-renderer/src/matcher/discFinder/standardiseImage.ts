import type { DiscGeometry } from '../../../../famous-curator/@types/trace/DiscGeometry';
import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';
import { quantileOf } from '../structureTrace/quantileOf';
import {
  FINDER_SKY_QUANTILE,
  STANDARD_HALF_WIDTH,
  STANDARD_MEDIAN,
  STANDARD_RADIUS,
} from './discFinder.constants';

/**
 * The galaxy cut out at a fixed scale and brightness stretch, so that a deep, sharp photo and
 * a survey cutout are measured alike. Outside the photo is sky.
 */
export function standardiseImage(
  image: DiscFinderImage,
  disc: DiscGeometry,
): { image: DiscFinderImage; disc: DiscGeometry } {
  const size = Math.round(2 * STANDARD_HALF_WIDTH * STANDARD_RADIUS);
  const step = disc.radiusPx / STANDARD_RADIUS;
  const taps = Math.min(8, Math.max(1, Math.ceil(step)));
  const sky = quantileOf(image.data, FINDER_SKY_QUANTILE);
  const data = new Float32Array(size * size);
  const rgba = image.rgba && new Uint8ClampedArray(4 * size * size);
  const left = disc.centerPx[0] - (step * size) / 2;
  const top = disc.centerPx[1] - (step * size) / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let value = 0;
      const colour = [0, 0, 0];
      for (let j = 0; j < taps; j++)
        for (let i = 0; i < taps; i++) {
          const px = Math.floor(left + (x + (i + 0.5) / taps) * step);
          const py = Math.floor(top + (y + (j + 0.5) / taps) * step);
          if (px < 0 || py < 0 || px >= image.width || py >= image.height) {
            value += sky;
            continue;
          }
          const at = py * image.width + px;
          value += image.data[at]!;
          if (rgba) for (let c = 0; c < 3; c++) colour[c]! += image.rgba![4 * at + c]!;
        }
      data[y * size + x] = value / taps ** 2;
      if (rgba) for (let c = 0; c < 3; c++) rgba[4 * (y * size + x) + c] = colour[c]! / taps ** 2;
    }
  if (STANDARD_MEDIAN > 0) stretch(data, size, sky);
  return {
    image: { width: size, height: size, data, ...(rgba ? { rgba } : {}) },
    disc: { ...disc, centerPx: [size / 2, size / 2], radiusPx: STANDARD_RADIUS },
  };
}

/** One power law, chosen so the typical disc pixel lands at `STANDARD_MEDIAN` of the peak. */
function stretch(data: Float32Array, size: number, sky: number): void {
  const inside: number[] = [];
  for (let y = 0; y < size; y += 2)
    for (let x = 0; x < size; x += 2)
      if (Math.hypot(x - size / 2, y - size / 2) < STANDARD_RADIUS)
        inside.push(Math.max(0, data[y * size + x]! - sky));
  const peak = quantileOf(inside, 0.995);
  const median = quantileOf(inside, 0.5);
  if (!(peak > 0 && median > 0 && median < peak)) return;
  const power = Math.min(3, Math.max(0.3, Math.log(STANDARD_MEDIAN) / Math.log(median / peak)));
  for (let i = 0; i < data.length; i++) data[i] = (Math.max(0, data[i]! - sky) / peak) ** power;
}
