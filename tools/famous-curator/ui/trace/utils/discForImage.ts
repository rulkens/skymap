import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';

/** A disc in the loaded photo's pixels: it may have been set on an image of another width. */
export function discForImage(
  disc: DiscGeometry,
  authoredWidth: number | undefined,
  width: number,
): DiscGeometry {
  const scale = authoredWidth ? width / authoredWidth : 1;
  return {
    centerPx: [disc.centerPx[0] * scale, disc.centerPx[1] * scale],
    radiusPx: disc.radiusPx * scale,
    paDeg: disc.paDeg,
    axisRatio: disc.axisRatio,
  };
}
