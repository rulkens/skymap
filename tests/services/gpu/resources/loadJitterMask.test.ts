import { describe, it, expect, vi, afterEach } from 'vitest';

import { loadJitterMask } from '../../../../src/services/gpu/resources/loadJitterMask';
import {
  BLUE_NOISE_MASK_SIZE,
  BLUE_NOISE_MASK_SLICES,
} from '../../../../src/data/volume/blueNoiseMask';
import { useFetchMock } from '../../../setup/fetchMock';

const WIDTH = BLUE_NOISE_MASK_SIZE;
const HEIGHT = BLUE_NOISE_MASK_SIZE * BLUE_NOISE_MASK_SLICES;

function fakeDevice() {
  const writeTexture = vi.fn();
  const texture = {} as GPUTexture;
  const device = { createTexture: () => texture, queue: { writeTexture } } as unknown as GPUDevice;
  return { device, texture, writeTexture };
}

const maskResponse = (bytes: number) => new Response(new Uint8Array(bytes), { status: 200 });

describe('loadJitterMask', () => {
  const fetch = useFetchMock();
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes the whole mask, one byte per texel, slices stacked vertically', async () => {
    fetch.mock.mockResolvedValue(maskResponse(WIDTH * HEIGHT));
    const { device, texture, writeTexture } = fakeDevice();

    expect(await loadJitterMask(device)).toBe(texture);

    expect(writeTexture).toHaveBeenCalledExactlyOnceWith(
      { texture },
      expect.any(ArrayBuffer),
      { bytesPerRow: WIDTH },
      [WIDTH, HEIGHT],
    );
  });

  it('a 200 with the wrong byte count leaves the texture unwritten and boot alive', async () => {
    // An SPA fallback answering the URL with index.html is a 200 too.
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetch.mock.mockResolvedValue(maskResponse(512));
    const { device, texture, writeTexture } = fakeDevice();

    expect(await loadJitterMask(device)).toBe(texture);

    expect(writeTexture).not.toHaveBeenCalled();
  });
});
