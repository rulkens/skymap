import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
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
  const group = cachedBindGroup(
    device,
    AERIAL_APPLY_LAYOUT,
    body.probeSky,
    resources.sampler,
    body.skyViewLut,
    body.transmittanceLut,
    resources.placeholderRing,
    body.scattering,
    resources.froxelInScatter,
    resources.froxelTransmittance,
    farDepthView,
  );
  drawFullscreen(pass, pipelines.probeSkyMultiply, group);
  drawFullscreen(pass, pipelines.probeSkyAdd, group);
};
