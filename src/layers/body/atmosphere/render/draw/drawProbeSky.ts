import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { drawFullscreen } from '../../../../../services/gpu/resources/drawFullscreen';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import type { AtmosphereUniformValues } from '../../@types/AtmosphereUniformValues';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { ATMOSPHERE_UNIFORMS_LAYOUT } from '../../data/atmosphereStructLayouts.constants';
import { AERIAL_APPLY_LAYOUT } from '../layouts/aerialApplyLayout';

/**
 * Draws only the sky of body `bodyId`'s atmosphere into a reflection-probe face: every pixel
 * takes the sky colour (`farDepthView` is the far placeholder, so no pixel has scene depth). Each
 * face is its own submit, so one buffer per body serves all six.
 */
export const drawProbeSky: DrawFn<
  AtmosphereDef,
  [bodyId: string, uniforms: AtmosphereUniformValues, farDepthView: GPUTextureView]
> = (pass, atmosphere, bodyId, uniforms, farDepthView) => {
  const { device, pipelines, resources } = atmosphere;
  const body = resources.bodies.cache.get(bodyId);
  if (body === undefined) return;
  writeUniformBuffer(device, body.probeSky, ATMOSPHERE_UNIFORMS_LAYOUT, uniforms);
  const group = bindGroup(device, AERIAL_APPLY_LAYOUT, {
    uniforms: body.probeSky,
    lutSamp: resources.sampler,
    skyViewLut: body.skyViewLut,
    transmittanceLut: body.transmittanceLut,
    ringTexture: resources.placeholderRing,
    params: body.scattering,
    froxelInScatter: resources.froxelInScatter,
    froxelTransmittance: resources.froxelTransmittance,
    sceneDepth: farDepthView,
  });
  drawFullscreen(pass, pipelines.probeSkyMultiply, group);
  drawFullscreen(pass, pipelines.probeSkyAdd, group);
};
