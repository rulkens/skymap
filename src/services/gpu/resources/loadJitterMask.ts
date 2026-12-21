/**
 * loadJitterMask — uploads the committed blue-noise jitter mask (`public/lut/blueNoise.bin`, baked
 * by `tools/lut/buildBlueNoiseMask.ts`) as the r8unorm texture every raymarch offsets its ray starts
 * with. A relative URL, like `loadEnvBrdfLut`: the mask rides the static shell, not the R2 manifest.
 *
 * A mask that fails to load is returned unwritten, never thrown: zeros march unjittered, which
 * shows a step grid but keeps the volumes on for the session.
 */

import { BLUE_NOISE_MASK_SIZE, BLUE_NOISE_MASK_SLICES } from '../../../data/volume/blueNoiseMask';

const MASK_URL = '/lut/blueNoise.bin';

export async function loadJitterMask(device: GPUDevice): Promise<GPUTexture> {
  const width = BLUE_NOISE_MASK_SIZE;
  const height = BLUE_NOISE_MASK_SIZE * BLUE_NOISE_MASK_SLICES;
  const texture = device.createTexture({
    label: 'jitter-mask',
    size: [width, height],
    format: 'r8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  try {
    const response = await fetch(MASK_URL);
    if (!response.ok) throw new Error(`status ${response.status}`);
    const bytes = await response.arrayBuffer();
    // A 200 can be the SPA fallback's HTML.
    if (bytes.byteLength !== width * height) {
      throw new Error(`${bytes.byteLength} bytes, expected ${width * height}`);
    }
    device.queue.writeTexture({ texture }, bytes, { bytesPerRow: width }, [width, height]);
  } catch (error) {
    console.warn(`${MASK_URL}: not loaded, volumes march unjittered`, error);
  }
  return texture;
}
