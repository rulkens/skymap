import { generateMipChain, mipLevelCount } from '../../../lib/generateMipChain';
import { textureSpec } from '../../../resources/textureSpec';
import { createTextureResource } from '../../../resources/createTextureResource';

/**
 * One material map as a mipped texture. No `flipY`, unlike the sphere bodies: baked mesh UVs
 * use the glTF/Blender convention (v=0 at the image's top row), which an unflipped copy gives.
 * `mipPipeline` is the blit for `format`, compiled by the caller.
 */
export function uploadMeshTexture(
  device: GPUDevice,
  label: string,
  format: GPUTextureFormat,
  src: ImageBitmap,
  mipPipeline: GPURenderPipeline,
): GPUTexture {
  const texture = createTextureResource(
    device,
    textureSpec(label, {
      size: [src.width, src.height, 1],
      format,
      mipLevelCount: mipLevelCount(src.width, src.height),
      // RENDER_ATTACHMENT is required: generateMipChain renders each level below 0 as a downsample pass.
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    }),
  );
  device.queue.copyExternalImageToTexture({ source: src }, { texture }, [src.width, src.height, 1]);
  generateMipChain(device, texture, mipPipeline);
  return texture;
}
