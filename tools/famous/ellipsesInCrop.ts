import type { RecipeErase } from '../famous-curator/plugin/recipe.ts';
import type { RotatedCrop } from '../famous-curator/plugin/cropExtract.ts';

/** Source-pixel ellipses in the frame of `rotatedExtract(source, crop)` resized by `scale`. */
export function ellipsesInCrop(
  ellipses: readonly RecipeErase[],
  crop: RotatedCrop,
  scale: number,
): RecipeErase[] {
  const cos = Math.cos((crop.rotationDeg * Math.PI) / 180);
  const sin = Math.sin((crop.rotationDeg * Math.PI) / 180);
  return ellipses.map((ellipse) => {
    const dx = ellipse.centerPx[0] - (crop.x + crop.width / 2);
    const dy = ellipse.centerPx[1] - (crop.y + crop.height / 2);
    return {
      centerPx: [
        (dx * cos + dy * sin + crop.width / 2) * scale,
        (dy * cos - dx * sin + crop.height / 2) * scale,
      ],
      radiusPx: ellipse.radiusPx * scale,
      axisRatio: ellipse.axisRatio,
      paDeg: ellipse.paDeg - crop.rotationDeg,
    };
  });
}
