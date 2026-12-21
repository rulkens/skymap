import { generateMipChain } from '../../../lib/generateMipChain';

/**
 * Fills `texture` (made at `src`'s size, with a full mip chain) from `src` and mips it. No
 * `flipY`, unlike the sphere bodies: baked mesh UVs use the glTF/Blender convention (v=0 at the
 * image's top row), which an unflipped copy gives. `mipPipeline` is the blit for its format,
 * compiled by the caller.
 */
export function uploadMeshTexture(
  device: GPUDevice,
  texture: GPUTexture,
  src: ImageBitmap,
  mipPipeline: GPURenderPipeline,
): void {
  device.queue.copyExternalImageToTexture({ source: src }, { texture }, [src.width, src.height, 1]);
  generateMipChain(device, texture, mipPipeline);
}
