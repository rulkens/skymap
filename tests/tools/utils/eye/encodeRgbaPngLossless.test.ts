/**
 * The eye maps carry DATA in alpha. A lossless-looking encoder that premultiplies,
 * or zeroes RGB under alpha 0, would still pass every visual check; only a bit
 * compare across all four channels catches it.
 */
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { RAW_DATA, type RawDataKey } from '../../../../tools/utils/io/rawDataRegistry';
import { encodeRgbaPngLossless } from '../../../../tools/utils/eye/encodeRgbaPngLossless';

const SIZE = 64;

async function syntheticPng(channels: 3 | 4): Promise<Buffer> {
  const px = Buffer.alloc(SIZE * SIZE * channels);
  for (let i = 0; i < SIZE * SIZE; i++) {
    px[i * channels] = (i * 7) & 255;
    px[i * channels + 1] = (i * 13) & 255;
    px[i * channels + 2] = (i * 29) & 255;
    // Every alpha value, including 0 and 255, over non-zero colour.
    if (channels === 4) px[i * channels + 3] = i & 255;
  }
  return sharp(px, { raw: { width: SIZE, height: SIZE, channels } })
    .png()
    .toBuffer();
}

describe('encodeRgbaPngLossless', () => {
  it('keeps all four channels bit-exact, including RGB under alpha 0', async () => {
    const source = await syntheticPng(4);
    const out = await encodeRgbaPngLossless(source);
    const a = await sharp(source).raw().toBuffer();
    const b = await sharp(out).raw().toBuffer();
    expect(b.equals(a)).toBe(true);
    expect(a[3]).toBe(0);
    expect(a[0] !== 0 || a[1] !== 0 || a[2] !== 0 || a[4] !== 0).toBe(true);
  });

  it('refuses a map without alpha rather than invent one', async () => {
    await expect(encodeRgbaPngLossless(await syntheticPng(3))).rejects.toThrow(/RGBA/);
  });
});

describe('eye.* registry rows', () => {
  it('stay under data/raw/eye/ and name a script or README for how they are made', () => {
    const keys = (Object.keys(RAW_DATA) as RawDataKey[]).filter((key) => key.startsWith('eye.'));
    expect(keys).not.toHaveLength(0);
    for (const key of keys) {
      expect(RAW_DATA[key].path, key).toMatch(/^data\/raw\/eye\//);
      expect(RAW_DATA[key].description, key).toMatch(/\.py|scripts|Provenance/);
    }
  });
});
