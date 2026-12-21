import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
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
    cachedBindGroup(
      device,
      AERIAL_BAKE_LAYOUT,
      body.scattering,
      body.skyViewParams,
      body.transmittanceLut,
      body.multiScatterLut,
      resources.sampler,
      body.shell,
      resources.froxelInScatter,
      resources.froxelTransmittance,
    ),
  );
  pass.dispatchWorkgroups(
    Math.ceil(FROXEL_DIMS.x / FROXEL_BAKE_WORKGROUP_SIZE),
    Math.ceil(FROXEL_DIMS.y / FROXEL_BAKE_WORKGROUP_SIZE),
    1,
  );
};
