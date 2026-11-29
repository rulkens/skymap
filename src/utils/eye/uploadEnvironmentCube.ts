import type { EyeEnvironment } from '../../@types/eye/EyeEnvironment';

const CUBE_FACES = 6;
const F16_RGBA_BYTES = 8;

/** An environment's prefiltered cube on the GPU (light.wesl `envCube`), or for null a 1-texel
 * placeholder to bind while the windows light the scene, never read then. One writeTexture per
 * (mip, face), rows tightly packed: writeTexture has no 256-byte row rule. */
export function uploadEnvironmentCube(
  device: GPUDevice,
  label: string,
  environment: EyeEnvironment | null,
): GPUTexture {
  const faceSize = environment?.faceSize ?? 1;
  const mipCount = environment?.mipCount ?? 1;
  const texture = device.createTexture({
    label,
    size: [faceSize, faceSize, CUBE_FACES],
    format: 'rgba16float',
    mipLevelCount: mipCount,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  if (environment === null) return texture;
  let offset = 0;
  for (let mip = 0; mip < mipCount; mip++) {
    const size = faceSize >> mip;
    for (let face = 0; face < CUBE_FACES; face++) {
      device.queue.writeTexture(
        { texture, mipLevel: mip, origin: [0, 0, face] },
        environment.cube,
        { offset, bytesPerRow: size * F16_RGBA_BYTES, rowsPerImage: size },
        [size, size, 1],
      );
      offset += size * size * F16_RGBA_BYTES;
    }
  }
  return texture;
}
