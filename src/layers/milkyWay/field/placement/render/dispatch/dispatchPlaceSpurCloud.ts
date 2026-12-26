import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { writeInstances } from '../../../../../../utils/gpu/writeInstances';
import { spurFootprintIntegral } from '../../../armClouds/utils/spurFootprintIntegral';
import { ensureBufferBytes } from '../../../../../../services/gpu/resources/ensureBufferBytes';
import { discLightScaleLength } from '../../../mixture/utils/discLightScaleLength';
import type { PlaceArmSpurCloudDispatchInput } from '../../@types/PlaceArmSpurCloudDispatchInput';
import type { PlacementDef } from '../../@types/PlacementDef';
import { ARM_SPUR_CLOUD_RECORD } from '../../data/armSpurCloudRecord.constants';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { PLACE_ARM_SPUR_CLOUD_LAYOUT } from '../layouts/placeSpurLayout';
import { PLACE_ARM_SPUR_CLOUD_UNIFORMS } from '../uniforms/placeArmSpurCloudUniforms';

const WORKGROUP_SIZE = 256;

/** The spur-cloud tier; same split as the arm cloud, and the same refusal to dispatch against an empty or collapsed pick table. */
export const dispatchPlaceSpurCloud: DispatchFn<
  PlacementDef,
  [input: PlaceArmSpurCloudDispatchInput]
> = (pass, placement, input) => {
  if (input.count <= 0 || input.spurArms.length === 0) return;
  const { geometry, tuning } = input;
  const { spurArms } = input;
  // The pick weight is computed here, not in the shader, which only reads the resulting table.
  const weight = Float32Array.from(spurArms, (s) => spurFootprintIntegral(s, geometry, tuning));
  const weightSum = weight.reduce((s, w) => s + w, 0);
  if (!(weightSum > 0)) return;
  const { device, resources, pipelines } = placement;
  const recordsData = new Float32Array((spurArms.length * ARM_SPUR_CLOUD_RECORD.size) >> 2);
  writeInstances(
    ARM_SPUR_CLOUD_RECORD,
    recordsData,
    {
      phase: Float32Array.from(spurArms, (s) => s.phase),
      pitch: Float32Array.from(spurArms, (s) => s.pitch),
      fadeRadius: Float32Array.from(spurArms, (s) => s.fadeRadius),
      spanStartLogR: Float32Array.from(spurArms, (s) => s.spanStartLogR),
      age: Float32Array.from(spurArms, (s) => s.age),
      weight,
    },
    spurArms.length,
  );
  const records = ensureBufferBytes(device, resources.spurRecords, recordsData.byteLength);
  device.queue.writeBuffer(records, 0, recordsData);
  writeUniformBuffer(device, resources.spurParams, PLACE_ARM_SPUR_CLOUD_UNIFORMS, {
    seed: input.seed,
    count: input.count,
    spurCount: input.spurArms.length,
    reservationOffset: input.offset,
    spurFlux: input.flux,
    weightSum,
    elongation: tuning.arms.spurs.elongation,
    sizeScale: tuning.arms.spurs.sizeScale,
    widthScale: tuning.arms.widthScale,
    excessScaleRatio: tuning.arms.excessScaleRatio,
    hLight: discLightScaleLength(geometry),
    diskHeight: geometry.diskHeight,
    armStartRadius: geometry.armStartRadius,
    armInnerRampW: geometry.armInnerRampW,
    armFullRadius: geometry.armFullRadius,
    waveAmount: geometry.waveAmount,
    diskScaleLen: geometry.diskScaleLen,
    warpStrength: geometry.warpStrength,
    warpTwist: geometry.warpTwist,
    warpStartRadius: geometry.warpStartRadius,
    outerRadius: geometry.outerRadius,
  });
  pass.setPipeline(pipelines.placeSpurCloud);
  pass.setBindGroup(
    0,
    bindGroup(device, PLACE_ARM_SPUR_CLOUD_LAYOUT, {
      params: resources.spurParams,
      spurRecords: records,
      comps: input.fieldCompsBuffer,
      fluxWeightOut: resources.spurFlux,
    }),
  );
  pass.dispatchWorkgroups(Math.ceil(input.count / WORKGROUP_SIZE));
};
