/**
 * createEarthTransmittanceLut — Earth's atmosphere transmittance table, baked once with the body
 * Layer's own bake shader and Earth's own scattering row, so the aurora dims toward the horizon
 * by the same air the sky is drawn with. A second copy of a table the body Layer already holds
 * (256x64 rgba16float, 128 KB): that one lives inside its atmosphere renderer, out of another
 * Layer's reach. This file is the aurora Layer's only import from the body Layer.
 */

import type { EarthTransmittanceLut } from '../@types/EarthTransmittanceLut';
import { createShaderModuleWithDevLog } from '../../../../../packages/shared/src/services/gpu/shaderCompileLogger';
import transmittanceCode from '../../../../services/gpu/shaders/atmosphere/transmittanceLut.wesl?static';
import { SCENE_EARTH } from '../../../../data/bodies/sceneEarth';
import { ATMOSPHERE_PARAMS } from '../../../body/atmosphere/data/atmosphereParams';
import {
  packScatteringParams,
  SCATTERING_PARAMS_BYTES,
} from '../../../body/atmosphere/render/packScatteringParams';

/** The body Layer's table size; the bake reads the texture's own dimensions. */
const SIZE = [256, 64] as const;
/** The bake shader's `@workgroup_size`. */
const WORKGROUP = 8;

export function createEarthTransmittanceLut(device: GPUDevice): EarthTransmittanceLut {
  const params = ATMOSPHERE_PARAMS[SCENE_EARTH.id];
  if (params === undefined)
    throw new Error('createEarthTransmittanceLut: Earth has no atmosphere row');
  const texture = device.createTexture({
    label: 'aurora-transmittance-lut',
    size: [SIZE[0], SIZE[1]],
    format: 'rgba16float',
    usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
  });
  const paramsBuffer = device.createBuffer({
    label: 'aurora-scattering-params',
    size: SCATTERING_PARAMS_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(paramsBuffer, 0, packScatteringParams(params));
  const pipeline = device.createComputePipeline({
    label: 'aurora-transmittance-pipeline',
    layout: 'auto',
    compute: {
      module: createShaderModuleWithDevLog(device, transmittanceCode, 'aurora.transmittanceLut'),
      entryPoint: 'cs',
    },
  });
  const encoder = device.createCommandEncoder({ label: 'aurora-transmittance-bake' });
  const pass = encoder.beginComputePass({ label: 'aurora-transmittance-pass' });
  pass.setPipeline(pipeline);
  pass.setBindGroup(
    0,
    device.createBindGroup({
      label: 'aurora-transmittance-bg',
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: paramsBuffer } },
        { binding: 1, resource: texture.createView() },
      ],
    }),
  );
  pass.dispatchWorkgroups(Math.ceil(SIZE[0] / WORKGROUP), Math.ceil(SIZE[1] / WORKGROUP));
  pass.end();
  device.queue.submit([encoder.finish()]);
  // The submit holds the buffer until the bake has run.
  paramsBuffer.destroy();
  return { texture, bottomKm: params.planetRadiusKm, topKm: params.atmosphereTopKm };
}
