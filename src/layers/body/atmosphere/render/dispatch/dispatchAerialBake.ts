import type { Ready } from '../../../../../@types/rendering/Ready';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { FROXEL_DIMS } from '../../data/froxelVolume';
import { FROXEL_BAKE_WORKGROUP_SIZE } from '../../data/lutSizes';
import { ensureAtmosphereBundle } from '../../utils/bundle/ensureAtmosphereBundle';

/**
 * Bake body `bodyId`'s in-scatter + transmittance froxel volumes into the caller's compute
 * pass, from the record `writeAerialPerspectiveUniforms` wrote. Skippable on a frame whose
 * apply reads no volume (`aerialBakeIsRead`).
 */
export function dispatchAerialBake(
  pass: GPUComputePassEncoder,
  atmosphere: Ready<AtmosphereDef>,
  bodyId: string,
): void {
  pass.setPipeline(atmosphere.pipelines.aerialBake);
  pass.setBindGroup(0, ensureAtmosphereBundle(atmosphere, bodyId).aerial.bakeGroup);
  pass.dispatchWorkgroups(
    Math.ceil(FROXEL_DIMS.x / FROXEL_BAKE_WORKGROUP_SIZE),
    Math.ceil(FROXEL_DIMS.y / FROXEL_BAKE_WORKGROUP_SIZE),
    1,
  );
}
