import type { Resourced } from '../../../../@types/rendering/Resourced';
import type { Renderer } from '../../../../@types/rendering/Renderer';
import { createTextureResource } from '../../../../services/gpu/resources/createTextureResource';
import type { AtmosphereDef } from '../@types/AtmosphereDef';
import { lutTexture } from '../render/textures/lutTexture';

/**
 * Called once per frame with the live tier's sky-view LUT texel size. Re-makes every baked
 * body's sky-view LUT at that size (and marks it unbaked) when it differs; a bind group over the
 * old texture is never reused, since `cachedBindGroup` keys on the texture.
 */
export function resizeSkyViewLuts(
  atmosphere: Resourced<AtmosphereDef>,
  size: readonly [number, number],
): void {
  for (const [bodyId, body] of atmosphere.resources.bodies.cache) {
    if (body.skyViewLut.width === size[0] && body.skyViewLut.height === size[1]) continue;
    body.skyViewLut.destroy();
    Object.assign(body, {
      skyViewLut: createTextureResource(
        atmosphere.device,
        lutTexture(size),
        `${atmosphere.label}.bodies[${bodyId}].skyViewLut`,
      ),
    });
    body.skyViewRecord.fill(NaN);
  }
}
