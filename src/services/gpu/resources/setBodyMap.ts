import type { TextureKind } from '../../../@types/data/TextureKind';
import type { BodyMapLayers } from '../../../@types/rendering/resources/BodyMapLayers';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { bodyTextureFormat } from '../../../utils/bodyTextures/bodyTextureFormat';
import { generateMipChain, mipLevelCount } from '../lib/generateMipChain';
import { mipChainPipeline } from '../lib/mipChainPipelines';

/**
 * Commit `bitmap` as `kind`'s map, in a fresh texture sized to it (format from
 * `bodyTextureFormat`), mipped except the horizon lattice. Awaits the mip pipeline before
 * touching `layers`, so nothing ever holds a retired texture. Retires only a prior committed
 * map, never the placeholder underneath.
 */
export async function setBodyMap(
  device: GPUDevice,
  layers: BodyMapLayers,
  kind: TextureKind,
  bitmap: ImageBitmap,
): Promise<void> {
  // Horizon posts are read by `textureLoad` in their baked row order (north first, 2 x 2
  // texels each): flipped, the block rows would swap sectors; mipped, nothing reads it.
  const postLattice = kind === 'horizon';
  const mipPipeline = postLattice
    ? null
    : await renderPipeline(device, mipChainPipeline(bodyTextureFormat(kind)));
  const fresh = device.createTexture({
    label: `${layers.spec.label}-${kind}`,
    size: [bitmap.width, bitmap.height, 1],
    format: bodyTextureFormat(kind),
    mipLevelCount: postLattice ? 1 : mipLevelCount(bitmap.width, bitmap.height),
    // RENDER_ATTACHMENT: generateMipChain renders each level below 0.
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  // flipY so v=0 is the south row; the material map is co-registered with the albedo.
  device.queue.copyExternalImageToTexture(
    { source: bitmap, flipY: !postLattice },
    { texture: fresh },
    [bitmap.width, bitmap.height, 1],
  );
  if (mipPipeline !== null) generateMipChain(device, fresh, mipPipeline);
  layers.committed.get(kind)?.destroy();
  layers.committed.set(kind, fresh);
}
