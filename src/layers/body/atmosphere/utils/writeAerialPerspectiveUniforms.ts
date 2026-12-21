import type { Resourced } from '../../../../@types/rendering/Resourced';
import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { AtmosphereDef } from '../@types/AtmosphereDef';
import type { AtmosphereUniformValues } from '../@types/AtmosphereUniformValues';
import { writeUniformBuffer } from '../../../../utils/gpu/writeUniformBuffer';
import { ATMOSPHERE_UNIFORMS_LAYOUT } from '../data/atmosphereStructLayouts.constants';

/**
 * Writes body `bodyId`'s shell uniforms for the frame's aerial perspective: the froxel bake and
 * the apply both unproject with them, so this is the frame's only write. Needs the body's LUTs
 * baked (`ensureAtmosphereBaked`) first.
 */
export function writeAerialPerspectiveUniforms(
  atmosphere: Resourced<AtmosphereDef>,
  bodyId: string,
  uniforms: AtmosphereUniformValues,
): void {
  const body = atmosphere.resources.bodies.cache.get(bodyId);
  if (body === undefined) return;
  writeUniformBuffer(atmosphere.device, body.shell, ATMOSPHERE_UNIFORMS_LAYOUT, uniforms);
}
