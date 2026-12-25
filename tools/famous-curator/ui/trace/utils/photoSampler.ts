import type { TraceImages } from '../../../@types/trace/TraceImages';

/** Nearest pixel of the photo at a position given in full-size image pixels. */
export function photoSampler(
  images: TraceImages,
): (px: number, py: number) => [number, number, number, number] | null {
  const { pixels } = images;
  const scale = pixels.width / images.width;
  return (px, py) => {
    const x = Math.floor(px * scale);
    const y = Math.floor(py * scale);
    if (x < 0 || y < 0 || x >= pixels.width || y >= pixels.height) return null;
    const i = (y * pixels.width + x) * 4;
    return [pixels.data[i]!, pixels.data[i + 1]!, pixels.data[i + 2]!, 255];
  };
}
