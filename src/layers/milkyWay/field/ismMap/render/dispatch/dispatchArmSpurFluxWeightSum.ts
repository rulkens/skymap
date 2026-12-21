import { cachedBindGroup } from '../../../../../../services/gpu/resources/cachedBindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { DispatchFluxWeightSumInput } from '../@types/DispatchFluxWeightSumInput';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { ARM_SPUR_FLUX_WEIGHT_SUM_LAYOUT } from '../layouts/armSpurFluxWeightSumLayout';

/** The reciprocal flux-weight sum of the ArmSpur placement into `spurCloudRenorm`; same ordering contract as `dispatchSurvivorSum`. */
export const dispatchArmSpurFluxWeightSum: DispatchFn<
  IsmMapDef,
  [input: DispatchFluxWeightSumInput]
> = (pass, ism, input) => {
  const { device, resources, pipelines } = ism;
  const params = new ArrayBuffer(16);
  new Uint32Array(params)[0] = input.count;
  device.queue.writeBuffer(resources.armSpurFluxParams, 0, params);
  pass.setPipeline(pipelines.armSpurFluxWeightSum);
  pass.setBindGroup(
    0,
    cachedBindGroup(
      device,
      ARM_SPUR_FLUX_WEIGHT_SUM_LAYOUT,
      resources.armSpurFluxParams,
      input.fluxWeightBuffer,
      resources.spurCloudRenorm,
    ),
  );
  pass.dispatchWorkgroups(1);
};
