import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';

/** sRGB pixels as the finder reads them: linear luma, with the colours kept. */
export function imageFromPixels(pixels: {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}): DiscFinderImage {
  const { width, height, data: rgba } = pixels;
  const data = new Float32Array(width * height);
  for (let i = 0; i < data.length; i++) {
    const luma = 0.299 * rgba[4 * i]! + 0.587 * rgba[4 * i + 1]! + 0.114 * rgba[4 * i + 2]!;
    data[i] = (luma / 255) ** 2.2;
  }
  return { width, height, data, rgba };
}
