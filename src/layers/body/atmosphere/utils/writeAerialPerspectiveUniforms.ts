import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { AtmosphereDef } from '../@types/AtmosphereDef';
import { ensureAtmosphereBundle } from './bundle/ensureAtmosphereBundle';

/**
 * The frame's ONLY write of body `bodyId`'s shell uniform record, which the froxel bake and
 * the apply both unproject with.
 */
export function writeAerialPerspectiveUniforms(
  atmosphere: Renderer<AtmosphereDef>,
  bodyId: string,
  uniforms: Float32Array,
): void {
  const bundle = ensureAtmosphereBundle(atmosphere, bodyId);
  atmosphere.device.queue.writeBuffer(bundle.shellUniformBuffer, 0, uniforms);
}
