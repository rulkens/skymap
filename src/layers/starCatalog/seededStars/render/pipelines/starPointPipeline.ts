import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StarPointPipelineOptions } from '../../@types/StarPointPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VERTEX from '../../../../../services/gpu/shaders/bodies/starPoints/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/starPoints/fragment.wesl?static';
import { STAR_POINTS_INSTANCE_LAYOUT } from '../layouts/starPointsInstanceLayout';
import { STAR_EXTINCTION_POINTS_LAYOUT } from '../layouts/starExtinctionPointsLayout';
import { STAR_POINTS_LAYOUT } from '../layouts/starPointsLayout';

/** The seeded stars' additive point sprites, extincted (group 1 is the dust) or plain (group 0 only); NO `depthStencil` because the hdr target has no depth attachment. */
export function starPointPipeline(opts: StarPointPipelineOptions): RenderPipelineSpec {
  return {
    label: 'star-points-pipeline',
    layout:
      opts.variant === 'plain'
        ? [STAR_POINTS_LAYOUT]
        : [STAR_POINTS_LAYOUT, STAR_EXTINCTION_POINTS_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: opts.variant === 'plain' ? 'vsPlain' : 'vs',
      buffers: STAR_POINTS_INSTANCE_LAYOUT,
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // One/one on premultiplied output: overlapping stars brighten, like the survey points.
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
