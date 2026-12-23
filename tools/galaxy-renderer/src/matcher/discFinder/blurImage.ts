import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';

/** Three box passes each way, about a Gaussian of `sigma` pixels. */
export function blurImage(image: DiscFinderImage, sigma: number): DiscFinderImage {
  const { width, height } = image;
  const reach = Math.max(1, Math.round(sigma));
  let data = Float32Array.from(image.data);
  const pass = (along: number, across: number, step: number, lane: number) => {
    const out = new Float32Array(data.length);
    for (let j = 0; j < across; j++) {
      const at = (i: number) => data[j * lane + Math.min(along - 1, Math.max(0, i)) * step]!;
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += at(k);
      for (let i = 0; i < along; i++) {
        out[j * lane + i * step] = sum / (2 * reach + 1);
        sum += at(i + reach + 1) - at(i - reach);
      }
    }
    data = out;
  };
  for (let n = 0; n < 3; n++) {
    pass(width, height, 1, width);
    pass(height, width, width, 1);
  }
  return { width, height, data };
}
