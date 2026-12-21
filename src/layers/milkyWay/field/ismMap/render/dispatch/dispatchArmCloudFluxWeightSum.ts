import { cachedBindGroup } from '../../../../../../services/gpu/resources/cachedBindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { DispatchFluxWeightSumInput } from '../@types/DispatchFluxWeightSumInput';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { ARM_CLOUD_FLUX_WEIGHT_SUM_LAYOUT } from '../layouts/armCloudFluxWeightSumLayout';

/** The reciprocal flux-weight sum of the ArmCloud placement into `armCloudRenorm`; same ordering contract as `dispatchSurvivorSum`. */
export const dispatchArmCloudFluxWeightSum: DispatchFn<
  IsmMapDef,
  [input: DispatchFluxWeightSumInput]
> = (pass, ism, input) => {
  const { device, resources, pipelines } = ism;
  const params = new ArrayBuffer(16);
  new Uint32Array(params)[0] = input.count;
  device.queue.writeBuffer(resources.armCloudFluxParams, 0, params);
  pass.setPipeline(pipelines.armCloudFluxWeightSum);
  pass.setBindGroup(
    0,
    cachedBindGroup(
      device,
      ARM_CLOUD_FLUX_WEIGHT_SUM_LAYOUT,
      resources.armCloudFluxParams,
      input.fluxWeightBuffer,
      resources.armCloudRenorm,
    ),
  );
  pass.dispatchWorkgroups(1);
};
