import type { Renderer } from '../../../../@types/rendering/Renderer';
import { createTextureResource } from '../../../../services/gpu/resources/createTextureResource';
import { resourcesFor } from '../../../../services/gpu/resources/resourcesFor';
import { textureSpec } from '../../../../services/gpu/resources/textureSpec';
import type { AtmosphereDef } from '../@types/AtmosphereDef';
import { ATMOSPHERE_PARAMS } from '../../../../data/atmosphere/atmosphereParams';

/**
 * Gives body `bodyId`'s atmosphere its host body's ring strip, so a ring in front of the shell is
 * not darkened by the shell's haze. A body with no atmosphere is a no-op.
 */
export function setAtmosphereRingTexture(
  atmosphere: Renderer<AtmosphereDef>,
  bodyId: string,
  bitmap: ImageBitmap,
): void {
  if (ATMOSPHERE_PARAMS[bodyId] === undefined) return;
  const { device } = atmosphere;
  const texture = createTextureResource(
    device,
    textureSpec({
      size: [bitmap.width, bitmap.height, 1],
      format: 'rgba8unorm-srgb',
      // RENDER_ATTACHMENT: Dawn rejects copyExternalImageToTexture without it.
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    }),
    `${atmosphere.label}.rings[${bodyId}].strip`,
  );
  device.queue.copyExternalImageToTexture({ source: bitmap }, { texture }, [
    bitmap.width,
    bitmap.height,
    1,
  ]);
  const ring = resourcesFor(device, atmosphere.resources.rings, bodyId);
  ring.strip.destroy();
  Object.assign(ring, { strip: texture });
}
