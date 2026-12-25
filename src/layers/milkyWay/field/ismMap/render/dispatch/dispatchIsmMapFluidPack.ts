import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { ISM_MAP_AZ } from '../../data/ismMapAz';
import { ISM_MAP_RINGS } from '../../data/ismMapRings';
import { ISM_MAP_WORKGROUP_SIZE } from '../../data/ismMapWorkgroupSize';
import { ismTexture } from '../../resident/utils/ismTexture';
import { FLUID_PACK_LAYOUT } from '../layouts/fluidPackLayout';

/** The run's last move: the straight repack of the final state into the map, the only write to it. */
export const dispatchIsmMapFluidPack: DispatchFn<IsmMapDef, [steps: number]> = (
  pass,
  ism,
  steps,
) => {
  // Step 0 only seeds, so the last dispatched step is steps - 1; even steps write B.
  const finalState = ismTexture(ism, (steps - 1) % 2 === 0 ? 'fluidStateB' : 'fluidStateA');
  pass.setPipeline(ism.pipelines.fluidPack);
  pass.setBindGroup(
    0,
    bindGroup(ism.device, FLUID_PACK_LAYOUT, { srcTex: finalState, dst: ismTexture(ism, 'map') }),
  );
  pass.dispatchWorkgroups(
    ISM_MAP_AZ / ISM_MAP_WORKGROUP_SIZE,
    ISM_MAP_RINGS / ISM_MAP_WORKGROUP_SIZE,
  );
};
