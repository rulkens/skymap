import type { Ready } from '../../../../../@types/rendering/Ready';
import type { MilkyWayCloudDef } from '../../@types/MilkyWayCloudDef';
import type { MilkyWayCloudDrawArgs } from '../../@types/MilkyWayCloudDrawArgs';
import { bufferBindGroup } from '../../../../../services/gpu/resources/bufferBindGroup';
import DUST from '../../../../../services/gpu/shaders/milkyWay/sprites/dust.wesl?static';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { cloudUniformValues } from '../../utils/cloudUniformValues';
import { drawCloudBillboards } from '../../utils/drawCloudBillboards';
import { MILKY_WAY_CLOUD_LAYOUT } from '../layouts/milkyWayCloudLayout';

/**
 * Multiplicative-transmittance dust into HDR, over the upsampled starlight and the cosmological
 * accumulation behind it. Skipped when the generation carved no dust layout (`dustBuf` null).
 */
export function drawMilkyWayCloudDust(
  pass: GPURenderPassEncoder,
  cloud: Ready<MilkyWayCloudDef>,
  args: MilkyWayCloudDrawArgs,
): void {
  const { dustBuf, dustCount } = args.buffers;
  if (dustBuf === null) return;
  const { device, pipelines, resources } = cloud;
  writeUniformBuffer(
    device,
    resources.dustUniforms,
    DUST.structs.Uniforms.uniform,
    cloudUniformValues(args),
  );
  pass.setPipeline(pipelines.dust);
  pass.setBindGroup(0, bufferBindGroup(device, MILKY_WAY_CLOUD_LAYOUT, resources.dustUniforms));
  drawCloudBillboards(pass, resources.corner, dustBuf, dustCount);
}
