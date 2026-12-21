import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { AtmosphereDef } from '../@types/AtmosphereDef';

/**
 * Writes body `bodyId`'s shell uniforms for the frame's aerial perspective: the froxel bake and
 * the apply both unproject with them, so this is the frame's only write. Needs the body's LUTs
 * baked (`ensureAtmosphereBaked`) first.
 */
export function writeAerialPerspectiveUniforms(
  atmosphere: Renderer<AtmosphereDef>,
  bodyId: string,
  uniforms: Float32Array,
): void {
  const body = atmosphere.resources.bodies.cache.get(bodyId);
  if (body === undefined) return;
  atmosphere.device.queue.writeBuffer(body.shell, 0, uniforms);
}
