import sharp from 'sharp';
import type { RecipeErase } from '../famous-curator/plugin/recipe.ts';

/**
 * Paint ellipses out of a starless picture: companions that are catalog
 * galaxies of their own, and rings StarNet leaves round bright stars. Running
 * after StarNet keeps field stars out of the rim the fill is made from.
 *
 * Each hole is filled by harmonic (Laplace) interpolation from its rim: it takes
 * the surrounding brightness gradient and invents no structure.
 */
export async function eraseEllipses(
  picturePath: string,
  ellipses: readonly RecipeErase[],
  outPath: string,
): Promise<void> {
  const { data, info } = await sharp(picturePath, { limitInputPixels: false })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (const ellipse of ellipses) fillEllipse(data, info.width, info.height, ellipse);
  await sharp(data, { raw: info, limitInputPixels: false }).png().toFile(outPath);
}

function fillEllipse(rgba: Buffer, width: number, height: number, ellipse: RecipeErase): void {
  const [cx, cy] = ellipse.centerPx;
  const { radiusPx, axisRatio, paDeg } = ellipse;
  const cos = Math.cos((paDeg * Math.PI) / 180);
  const sin = Math.sin((paDeg * Math.PI) / 180);

  const hole: number[] = [];
  const inHole = new Uint8Array(width * height);
  const reach = Math.ceil(radiusPx);
  for (let y = Math.max(0, Math.floor(cy - reach)); y < Math.min(height, cy + reach + 1); y++) {
    for (let x = Math.max(0, Math.floor(cx - reach)); x < Math.min(width, cx + reach + 1); x++) {
      const u = (x - cx) * cos + (y - cy) * sin;
      const v = (y - cy) * cos - (x - cx) * sin;
      if ((u / radiusPx) ** 2 + (v / (radiusPx * axisRatio)) ** 2 > 1) continue;
      hole.push(y * width + x);
      inHole[y * width + x] = 1;
    }
  }

  const neighbours = (i: number): number[] => {
    const x = i % width;
    return [
      x > 0 ? i - 1 : -1,
      x < width - 1 ? i + 1 : -1,
      i - width,
      i + width < width * height ? i + width : -1,
    ].filter((j) => j >= 0);
  };
  const rim = hole.flatMap((i) => neighbours(i).filter((j) => !inHole[j]));
  if (rim.length === 0) return;

  // Successive over-relaxation; this omega converges in a few passes per pixel of width.
  const omega = 2 / (1 + Math.sin(Math.PI / (2 * reach + 1)));
  for (let channel = 0; channel < 3; channel++) {
    const start = rim.reduce((sum, j) => sum + rgba[j * 4 + channel]!, 0) / rim.length;
    const value = new Float32Array(width * height);
    for (const j of rim) value[j] = rgba[j * 4 + channel]!;
    for (const i of hole) value[i] = start;
    for (let pass = 0; pass < 6 * reach; pass++) {
      for (const i of hole) {
        const around = neighbours(i);
        const mean = around.reduce((sum, j) => sum + value[j]!, 0) / around.length;
        value[i] = value[i]! + omega * (mean - value[i]!);
      }
    }
    for (const i of hole) rgba[i * 4 + channel] = Math.round(Math.min(255, Math.max(0, value[i]!)));
  }
}
