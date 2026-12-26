import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import type { AtmosphereUniformValues } from '../../@types/AtmosphereUniformValues';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { ATMOSPHERE_UNIFORMS_LAYOUT } from '../../data/atmosphereStructLayouts.constants';
import type { AtmosphereShellDepth } from '../../@types/AtmosphereShellDepth';
import { drawShellMesh } from '../../utils/drawShellMesh';
import { writeShellDepthFrame } from '../../utils/writeShellDepthFrame';
import { SHELL_LAYOUT } from '../layouts/shellLayout';

/**
 * Draws body `bodyId`'s atmosphere as a haze shell around it, seen from outside: it dims what is
 * behind it by the air's extinction, then adds the sunlit scatter (one draw where the device can
 * blend two sources). From inside the atmosphere `drawAerialPerspective` draws instead. `depth`
 * gives each pixel's scene distance, so geometry in front of the shell is not hazed.
 */
export const drawAtmosphereShell: DrawFn<
  AtmosphereDef,
  [bodyId: string, uniforms: AtmosphereUniformValues, depth: AtmosphereShellDepth]
> = (pass, atmosphere, bodyId, uniforms, depth) => {
  const { device, pipelines, resources } = atmosphere;
  const body = resources.bodies.cache.get(bodyId);
  if (body === undefined) return;
  writeUniformBuffer(device, body.shell, ATMOSPHERE_UNIFORMS_LAYOUT, uniforms);
  writeShellDepthFrame(atmosphere, body.shellDepthFrame, depth);
  drawShellMesh(
    pass,
    resources.mesh,
    bindGroup(device, SHELL_LAYOUT, {
      uniforms: body.shell,
      lutSamp: resources.sampler,
      skyViewLut: body.skyViewLut,
      transmittanceLut: body.transmittanceLut,
      ringTexture: resources.rings.cache.get(bodyId)?.strip ?? resources.placeholderRing,
      sceneDepth: depth.view,
      depthFrame: body.shellDepthFrame,
    }),
    [pipelines.shell, pipelines.shellAdd],
  );
};
