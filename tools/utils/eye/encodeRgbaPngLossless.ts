import sharp from 'sharp';

/**
 * Re-encode a PNG whose alpha is DATA (relief height), a little smaller than the
 * Pillow output, and prove all four channels of every pixel survive. sharp's raw output is straight
 * (never premultiplied) alpha, so RGB under alpha 0 is kept; the byte compare is
 * the guard, because a premultiply anywhere would silently bend the colour map.
 */
export async function encodeRgbaPngLossless(source: string | Buffer): Promise<Buffer> {
  const { data, info } = await sharp(source).raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 4) throw new Error(`expected RGBA, got ${info.channels} channels`);
  const raw = { width: info.width, height: info.height, channels: 4 as const };

  // Never pass `effort`: sharp reads it as a palette request and quantises (lossy, caught by
  // the compare below). Adaptive filtering halves the size of the default filter.
  const png = await sharp(data, { raw })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();

  const back = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  if (
    back.info.width !== info.width ||
    back.info.height !== info.height ||
    back.info.channels !== 4
  ) {
    throw new Error('re-encoded PNG changed shape');
  }
  const at = data.findIndex((byte, i) => byte !== back.data[i]);
  if (at !== -1) {
    throw new Error(`round trip differs at byte ${at} (pixel ${at >> 2}, channel ${at & 3})`);
  }
  return png;
}
