import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { FROXEL_DIMS } from '../../data/froxelVolume';
import { FROXEL_BAKE_WORKGROUP_SIZE } from '../../data/lutSizes.constants';
import { AERIAL_BAKE_LAYOUT } from '../layouts/aerialBakeLayout';

/**
 * Bakes body `bodyId`'s in-scatter and transmittance volumes (the haze along each view ray) in
 * the caller's compute pass, from the shell uniforms `writeAerialPerspectiveUniforms` wrote.
 * Skippable on a frame whose apply reads no volume (`aerialBakeIsRead`).
 */
export const dispatchAerialBake: DispatchFn<AtmosphereDef, [bodyId: string]> = (
  pass,
  atmosphere,
  bodyId,
) => {
  const { device, pipelines, resources } = atmosphere;
  const body = resources.bodies.cache.get(bodyId);
  if (body === undefined) return;
  pass.setPipeline(pipelines.aerialBake);
  // Binding 5 is the SHELL's uniform buffer, the same one the apply binds at binding 0: bake and
  // apply must unproject identical rays or the volume is read along a ray it was never marched down.
  pass.setBindGroup(
    0,
    bindGroup(device, AERIAL_BAKE_LAYOUT, {
      params: body.scattering,
      view: body.skyViewParams,
      transmittanceLut: body.transmittanceLut,
      multiScatterLut: body.multiScatterLut,
      lutSamp: resources.sampler,
      uniforms: body.shell,
      outInScatter: resources.froxelInScatter,
      outTransmittance: resources.froxelTransmittance,
    }),
  );
  pass.dispatchWorkgroups(
    Math.ceil(FROXEL_DIMS.x / FROXEL_BAKE_WORKGROUP_SIZE),
    Math.ceil(FROXEL_DIMS.y / FROXEL_BAKE_WORKGROUP_SIZE),
    1,
  );
};
