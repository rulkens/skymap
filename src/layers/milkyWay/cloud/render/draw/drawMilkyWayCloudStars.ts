import type { Ready } from '../../../../../@types/rendering/Ready';
import type { MilkyWayCloudDef } from '../../@types/MilkyWayCloudDef';
import type { MilkyWayCloudDrawArgs } from '../../@types/MilkyWayCloudDrawArgs';
import { bufferBindGroup } from '../../../../../services/gpu/resources/bufferBindGroup';
import STARS from '../../../../../services/gpu/shaders/milkyWay/sprites/stars.wesl?static';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { cloudUniformValues } from '../../utils/cloudUniformValues';
import { drawCloudBillboards } from '../../utils/drawCloudBillboards';
import { MILKY_WAY_CLOUD_LAYOUT } from '../layouts/milkyWayCloudLayout';

/**
 * Additive star billboards into the reduced-resolution `mw-aggregate` target, so
 * `args.viewportPx` must be that target's size: the vertex stage's pixel clamp is in its pixels.
 */
export function drawMilkyWayCloudStars(
  pass: GPURenderPassEncoder,
  cloud: Ready<MilkyWayCloudDef>,
  args: MilkyWayCloudDrawArgs,
): void {
  const { device, pipelines, resources } = cloud;
  writeUniformBuffer(
    device,
    resources.starUniforms,
    STARS.structs.Uniforms.uniform,
    cloudUniformValues(args),
  );
  pass.setPipeline(pipelines.stars);
  pass.setBindGroup(0, bufferBindGroup(device, MILKY_WAY_CLOUD_LAYOUT, resources.starUniforms));
  drawCloudBillboards(pass, resources.corner, args.buffers.starBuf, args.buffers.starCount);
}
