import type { DiscGeometry } from '../../../../famous-curator/@types/trace/DiscGeometry';
import type { DiscFinderImage } from '../../../@types/matcher/DiscFinderImage';

/**
 * ln(B/R) and ln(G/R) of the core (inside 0.15 disc radii) and of the disc (0.3 to 0.8),
 * measured on the display bytes as in training. NaN without colour.
 */
export function measureColour(image: DiscFinderImage, disc: DiscGeometry): number[] {
  const { width, height, rgba } = image;
  const { centerPx, radiusPx } = disc;
  return [
    [0, 0.15],
    [0.3, 0.8],
  ].flatMap(([inner, outer]) => {
    if (!rgba) return [NaN, NaN];
    let red = 0;
    let green = 0;
    let blue = 0;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const r = Math.hypot(x - centerPx[0], y - centerPx[1]) / radiusPx;
        if (r < inner! || r >= outer!) continue;
        const i = 4 * (y * width + x);
        red += rgba[i]!;
        green += rgba[i + 1]!;
        blue += rgba[i + 2]!;
      }
    return [Math.log((blue + 1) / (red + 1)), Math.log((green + 1) / (red + 1))];
  });
}
