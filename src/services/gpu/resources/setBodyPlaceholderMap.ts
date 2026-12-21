import type { AtlasTileRect } from '../../../@types/data/AtlasTileRect';
import type { TextureKind } from '../../../@types/data/TextureKind';
import type { BodyMapLayers } from '../../../@types/rendering/resources/BodyMapLayers';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { bodyTextureFormat } from '../../../utils/bodyTextures/bodyTextureFormat';
import { generateMipChain, mipLevelCount } from '../lib/generateMipChain';
import { mipChainPipeline } from '../lib/mipChainPipelines';

/**
 * `setBodyMap`'s twin: seeds `kind`'s PLACEHOLDER layer from one tile of the shared atlas.
 * `rect` is in UNFLIPPED source coordinates and only that rect is copied. Never touches a
 * committed map, so arrival order is irrelevant.
 */
export async function setBodyPlaceholderMap(
  device: GPUDevice,
  layers: BodyMapLayers,
  kind: TextureKind,
  atlas: ImageBitmap,
  rect: AtlasTileRect,
): Promise<void> {
  const mipPipeline = await renderPipeline(device, mipChainPipeline(bodyTextureFormat(kind)));
  const fresh = device.createTexture({
    label: `${layers.spec.label}-placeholder-${kind}`,
    size: [rect.w, rect.h, 1],
    format: bodyTextureFormat(kind),
    mipLevelCount: mipLevelCount(rect.w, rect.h),
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  // `origin` is in UNFLIPPED source coordinates; `flipY` then applies to the selected
  // region alone, matching a standalone `setBodyMap`. The mock device rasterises
  // nothing, so a wrong-row crop passes CI and is visibly wrong on screen.
  device.queue.copyExternalImageToTexture(
    { source: atlas, origin: { x: rect.x, y: rect.y }, flipY: true },
    { texture: fresh },
    [rect.w, rect.h, 1],
  );
  generateMipChain(device, fresh, mipPipeline);
  layers.placeholders.get(kind)?.destroy();
  layers.placeholders.set(kind, fresh);
}
