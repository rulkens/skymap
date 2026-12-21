import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StarPointPipelineOptions } from '../../@types/StarPointPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VERTEX from '../../../../../services/gpu/shaders/bodies/starPoints/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/starPoints/fragment.wesl?static';
import { EXTINCTION_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/extinction';
import { STAR_POINTS_INSTANCE_LAYOUT } from '../layouts/starPointsInstanceLayout';
import { STAR_POINTS_LAYOUT } from '../layouts/starPointsLayout';

/** The seeded stars' additive point sprites; NO `depthStencil` because the hdr target has no depth attachment. */
export function starPointPipeline(opts: StarPointPipelineOptions): RenderPipelineSpec {
  return {
    label: 'star-points-pipeline',
    layout: [STAR_POINTS_LAYOUT, EXTINCTION_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: STAR_POINTS_INSTANCE_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // One/one on premultiplied output: overlapping stars brighten, like the survey points.
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
