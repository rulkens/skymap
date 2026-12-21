import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { MilkyWayCloudDef } from '../../@types/MilkyWayCloudDef';
import type { MilkyWayCloudDrawArgs } from '../../@types/MilkyWayCloudDrawArgs';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import DUST from '../../../../../services/gpu/shaders/milkyWay/sprites/dust.wesl?static';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { cloudUniformValues } from '../../utils/cloudUniformValues';
import { drawCloudBillboards } from '../../utils/drawCloudBillboards';
import { MILKY_WAY_CLOUD_LAYOUT } from '../layouts/milkyWayCloudLayout';

/**
 * Multiplicative-transmittance dust into HDR, over the upsampled starlight and the cosmological
 * accumulation behind it. Skipped when the generation carved no dust layout (`dustBuf` null).
 */
export const drawMilkyWayCloudDust: DrawFn<MilkyWayCloudDef, [args: MilkyWayCloudDrawArgs]> = (
  pass,
  cloud,
  args,
) => {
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
  pass.setBindGroup(
    0,
    bindGroup(device, MILKY_WAY_CLOUD_LAYOUT, { uniforms: resources.dustUniforms }),
  );
  drawCloudBillboards(pass, resources.corner, dustBuf, dustCount);
};
