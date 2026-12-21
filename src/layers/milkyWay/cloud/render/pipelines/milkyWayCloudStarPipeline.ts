/** The additive star billboards; no `depthStencil` (order-independent glow sharing targets that manage their own depth). */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { MilkyWayCloudPipelineOptions } from '../../@types/MilkyWayCloudPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import STARS from '../../../../../services/gpu/shaders/milkyWay/sprites/stars.wesl?static';
import { MILKY_WAY_CLOUD_CORNER_LAYOUT } from '../layouts/milkyWayCloudCornerLayout';
import { MILKY_WAY_CLOUD_LAYOUT } from '../layouts/milkyWayCloudLayout';
import { MILKY_WAY_CLOUD_STAR_INSTANCE_LAYOUT } from '../layouts/milkyWayCloudStarInstanceLayout';

export function milkyWayCloudStarPipeline(opts: MilkyWayCloudPipelineOptions): RenderPipelineSpec {
  return {
    label: 'milkyWayCloud-star-pipeline',
    layout: [MILKY_WAY_CLOUD_LAYOUT],
    vertex: {
      module: STARS,
      entryPoint: 'vs',
      buffers: [MILKY_WAY_CLOUD_CORNER_LAYOUT, MILKY_WAY_CLOUD_STAR_INSTANCE_LAYOUT],
    },
    fragment: {
      module: STARS,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
