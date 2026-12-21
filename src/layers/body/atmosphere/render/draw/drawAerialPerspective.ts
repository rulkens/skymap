import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { drawFullscreen } from '../../../../../services/gpu/resources/drawFullscreen';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { AERIAL_APPLY_LAYOUT } from '../layouts/aerialApplyLayout';

/**
 * Hazes everything already drawn by the air between it and the camera, for a camera inside body
 * `bodyId`'s atmosphere: the farther a pixel, the more it fades toward the sky colour.
 * `depthView` gives each pixel's distance; empty sky takes the sky's own colour instead.
 */
export const drawAerialPerspective: DrawFn<
  AtmosphereDef,
  [bodyId: string, depthView: GPUTextureView]
> = (pass, atmosphere, bodyId, depthView) => {
  const { device, pipelines, resources } = atmosphere;
  const body = resources.bodies.cache.get(bodyId);
  if (body === undefined) return;
  const group = bindGroup(device, AERIAL_APPLY_LAYOUT, {
    uniforms: body.shell,
    lutSamp: resources.sampler,
    skyViewLut: body.skyViewLut,
    transmittanceLut: body.transmittanceLut,
    // ALWAYS the placeholder strip, never the body's ring: inside the shell `tNear` is 0, short of
    // any ring's `tRing`, so the shader's ring-in-front branch is unreachable.
    ringTexture: resources.placeholderRing,
    params: body.scattering,
    froxelInScatter: resources.froxelInScatter,
    froxelTransmittance: resources.froxelTransmittance,
    sceneDepth: depthView,
  });
  drawFullscreen(pass, pipelines.aerialApply, group);
  if (pipelines.aerialApplyAdd) drawFullscreen(pass, pipelines.aerialApplyAdd, group);
};
