import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { compilePipeline } from '../../../../../../packages/shared/src/services/gpu/pipelines/compilePipeline';
import type { JobFn } from '../../../../../@types/rendering/JobFn';
import {
  LUT_WORKGROUP_SIZE,
  TRANSMITTANCE_LUT_SIZE,
} from '../../../../../data/atmosphere/atmosphereLut.constants';
import type { AuroraDef } from '../../@types/AuroraDef';
import { EARTH_TRANSMITTANCE_LAYOUT } from '../layouts/earthTransmittanceLayout';

/** Bakes Earth's transmittance table once, with the body Layer's own bake shader. */
export const bakeEarthTransmittance: JobFn<AuroraDef, [], void> = async (aurora) => {
  const { device, pipelines, resources } = aurora;
  const pipeline = (await compilePipeline(device, pipelines.transmittance)
    .promise) as GPUComputePipeline;
  const encoder = device.createCommandEncoder({ label: 'aurora-transmittance-bake' });
  const pass = encoder.beginComputePass({ label: 'aurora-transmittance-pass' });
  pass.setPipeline(pipeline);
  pass.setBindGroup(
    0,
    bindGroup(device, EARTH_TRANSMITTANCE_LAYOUT, {
      params: resources.scattering,
      outTex: resources.transmittanceLut,
    }),
  );
  pass.dispatchWorkgroups(
    Math.ceil(TRANSMITTANCE_LUT_SIZE[0] / LUT_WORKGROUP_SIZE),
    Math.ceil(TRANSMITTANCE_LUT_SIZE[1] / LUT_WORKGROUP_SIZE),
  );
  pass.end();
  device.queue.submit([encoder.finish()]);
};
