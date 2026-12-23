import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';
import { quantileOf } from '../structureTrace/quantileOf';
import { FINDER_SIZE, FINDER_SKY_QUANTILE } from './discFinder.constants';

/** Box-averaged down to the working size, sky subtracted; `scale` maps back to input pixels. */
export function prepareImage(image: DiscFinderImage): {
  image: DiscFinderImage;
  scale: number;
  noise: number;
} {
  const scale = Math.max(1, Math.max(image.width, image.height) / FINDER_SIZE);
  const width = Math.max(1, Math.round(image.width / scale));
  const height = Math.max(1, Math.round(image.height / scale));
  const data = new Float32Array(width * height);
  const count = new Float32Array(width * height);
  for (let y = 0; y < image.height; y++) {
    const row = Math.min(height - 1, Math.floor((y * height) / image.height));
    for (let x = 0; x < image.width; x++) {
      const i = row * width + Math.min(width - 1, Math.floor((x * width) / image.width));
      data[i]! += image.data[y * image.width + x]!;
      count[i]!++;
    }
  }
  for (let i = 0; i < data.length; i++) data[i]! /= count[i] || 1;
  const sky = quantileOf(data, FINDER_SKY_QUANTILE);
  const median = quantileOf(data, 0.2);
  for (let i = 0; i < data.length; i++) data[i] = Math.max(0, data[i]! - sky);
  return {
    image: { width, height, data },
    scale: image.width / width,
    noise: Math.max(median - sky, 1e-4),
  };
}
