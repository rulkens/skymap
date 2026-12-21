import type { DustOccupancy } from '../../../@types/data/volume/DustOccupancy';

/** The occupancy codes as an r8uint 3D texture, one texel per brick; the caller owns it. */
export function uploadDustOccupancy(device: GPUDevice, { grid, codes }: DustOccupancy): GPUTexture {
  const size = { width: grid[0], height: grid[1], depthOrArrayLayers: grid[2] };
  const texture = device.createTexture({
    label: 'dust-occupancy',
    size,
    format: 'r8uint',
    dimension: '3d',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture(
    { texture },
    codes,
    { bytesPerRow: grid[0], rowsPerImage: grid[1] },
    size,
  );
  return texture;
}
