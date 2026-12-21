import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { ATMOSPHERE_PARAMS } from '../../data/atmosphereParams';
import { ensureAtmosphereBundle } from './ensureAtmosphereBundle';
import { textureSpec } from '../../../../../services/gpu/resources/textureSpec';
import { createTextureResource } from '../../../../../services/gpu/resources/createTextureResource';

/**
 * Upload the host body's ring-alpha strip at binding 4, replacing the 1x1 transparent
 * placeholder, so a ring in FRONT of the atmosphere is not darkened by the shell's over-blend.
 * A body with no atmosphere is a no-op: the ring link is optional by data.
 */
export function setAtmosphereRingTexture(
  atmosphere: Renderer<AtmosphereDef>,
  bodyId: string,
  bitmap: ImageBitmap,
): void {
  if (ATMOSPHERE_PARAMS[bodyId] === undefined) return;
  const bundle = ensureAtmosphereBundle(atmosphere, bodyId);
  const { device } = atmosphere;
  bundle.ringTexture?.destroy();
  const texture = createTextureResource(
    device,
    textureSpec(`atmosphere-ring-${bodyId}`, {
      size: [bitmap.width, bitmap.height, 1],
      format: 'rgba8unorm-srgb',
      // RENDER_ATTACHMENT: Dawn rejects copyExternalImageToTexture without it.
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    }),
  );
  device.queue.copyExternalImageToTexture({ source: bitmap }, { texture }, [
    bitmap.width,
    bitmap.height,
    1,
  ]);
  bundle.ringTexture = texture;
  bundle.shellBindGroup = null;
  bundle.probeBindGroup = null;
}
