import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import type { DispatchSurvivorSumInput } from '../@types/DispatchSurvivorSumInput';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { SURVIVOR_SUM_LAYOUT } from '../layouts/survivorSumLayout';

/**
 * Survivor mass sum and the Larson renorm scale into `dustRenorm`. Must run after the placement
 * dispatch that filled `massBuffer`, in the same submit, so it reads that placement's masses.
 */
export const dispatchSurvivorSum: DispatchFn<IsmMapDef, [input: DispatchSurvivorSumInput]> = (
  pass,
  ism,
  input,
) => {
  const { device, resources, pipelines } = ism;
  const params = new ArrayBuffer(16);
  new Uint32Array(params)[0] = input.count;
  new Float32Array(params)[1] = input.totalMass;
  device.queue.writeBuffer(resources.survivorParams, 0, params);
  pass.setPipeline(pipelines.survivorSum);
  pass.setBindGroup(
    0,
    bindGroup(device, SURVIVOR_SUM_LAYOUT, {
      survivorParams: resources.survivorParams,
      massBuf: input.massBuffer,
      renormScaleOut: resources.dustRenorm,
    }),
  );
  pass.dispatchWorkgroups(1);
};
