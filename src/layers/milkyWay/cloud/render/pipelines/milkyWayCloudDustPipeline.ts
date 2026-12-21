/** The multiplicative-transmittance dust billboards; no `depthStencil`, like the stars. */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { MilkyWayCloudPipelineOptions } from '../../@types/MilkyWayCloudPipelineOptions';
import DUST from '../../../../../services/gpu/shaders/milkyWay/sprites/dust.wesl?static';
import { MILKY_WAY_DUST_BLEND } from '../../data/milkyWayDustBlend.constants';
import { MILKY_WAY_CLOUD_CORNER_LAYOUT } from '../layouts/milkyWayCloudCornerLayout';
import { MILKY_WAY_CLOUD_DUST_INSTANCE_LAYOUT } from '../layouts/milkyWayCloudDustInstanceLayout';
import { MILKY_WAY_CLOUD_LAYOUT } from '../layouts/milkyWayCloudLayout';

export function milkyWayCloudDustPipeline(opts: MilkyWayCloudPipelineOptions): RenderPipelineSpec {
  return {
    label: 'milkyWayCloud-dust-pipeline',
    layout: [MILKY_WAY_CLOUD_LAYOUT],
    vertex: {
      module: DUST,
      entryPoint: 'vs',
      buffers: [MILKY_WAY_CLOUD_CORNER_LAYOUT, MILKY_WAY_CLOUD_DUST_INSTANCE_LAYOUT],
    },
    fragment: {
      module: DUST,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: MILKY_WAY_DUST_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
