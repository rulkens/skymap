import type { TextureSpec } from '../../../@types/rendering/resources/TextureSpec';

/** The GPU texture a texture spec describes, labelled with the spec's label and holding its initial contents. */
export function createTextureResource(device: GPUDevice, spec: TextureSpec): GPUTexture {
  const texture = device.createTexture({ label: spec.label, ...spec.descriptor });
  const { initial } = spec;
  if (initial === undefined) return texture;
  if ('bytes' in initial) {
    device.queue.writeTexture(
      { texture },
      initial.bytes as GPUAllowSharedBufferSource,
      { bytesPerRow: initial.bytesPerRow },
      { width: texture.width, height: texture.height },
    );
    return texture;
  }
  initial.layers.forEach((bitmap, z) => {
    if (bitmap === undefined) return;
    device.queue.copyExternalImageToTexture(
      { source: bitmap },
      { texture, origin: { x: 0, y: 0, z } },
      [texture.width, texture.height],
    );
  });
  return texture;
}
