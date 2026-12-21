import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { MilkyWayCloudDef } from '../../@types/MilkyWayCloudDef';
import type { MilkyWayCloudDrawArgs } from '../../@types/MilkyWayCloudDrawArgs';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import STARS from '../../../../../services/gpu/shaders/milkyWay/sprites/stars.wesl?static';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { cloudUniformValues } from '../../utils/cloudUniformValues';
import { drawCloudBillboards } from '../../utils/drawCloudBillboards';
import { MILKY_WAY_CLOUD_LAYOUT } from '../layouts/milkyWayCloudLayout';

/**
 * Additive star billboards into the reduced-resolution `mw-aggregate` target, so
 * `args.viewportPx` must be that target's size: the vertex stage's pixel clamp is in its pixels.
 */
export const drawMilkyWayCloudStars: DrawFn<MilkyWayCloudDef, [args: MilkyWayCloudDrawArgs]> = (
  pass,
  cloud,
  args,
) => {
  const { device, pipelines, resources } = cloud;
  writeUniformBuffer(
    device,
    resources.starUniforms,
    STARS.structs.Uniforms.uniform,
    cloudUniformValues(args),
  );
  pass.setPipeline(pipelines.stars);
  pass.setBindGroup(
    0,
    bindGroup(device, MILKY_WAY_CLOUD_LAYOUT, { uniforms: resources.starUniforms }),
  );
  drawCloudBillboards(pass, resources.corner, args.buffers.starBuf, args.buffers.starCount);
};
