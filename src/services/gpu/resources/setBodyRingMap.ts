import type { BodyMapLayers } from '../../../@types/rendering/resources/BodyMapLayers';

/**
 * Commit a ring's radial alpha strip (an N x1 `texture_2d`) as `layers`' `ring` map: one level,
 * not flipped, because the fragment reads one row of it. Retires only a prior strip.
 */
export function setBodyRingMap(
  device: GPUDevice,
  layers: BodyMapLayers,
  bitmap: ImageBitmap,
): void {
  const fresh = device.createTexture({
    label: `${layers.spec.label}-ring`,
    size: [bitmap.width, bitmap.height, 1],
    format: 'rgba8unorm-srgb',
    // RENDER_ATTACHMENT: Dawn rejects copyExternalImageToTexture without it.
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  device.queue.copyExternalImageToTexture({ source: bitmap }, { texture: fresh }, [
    bitmap.width,
    bitmap.height,
    1,
  ]);
  layers.committed.get('ring')?.destroy();
  layers.committed.set('ring', fresh);
}
