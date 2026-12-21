/** sampledTrailPipeline: additive screen-space trail quads. No depthStencil: the HDR target has no depth attachment. */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SampledTrailPipelineOptions } from '../../@types/SampledTrailPipelineOptions';
import VERTEX from '../../../../shaders/bodies/sampledTrail/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/bodies/sampledTrail/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../lib/blendStates';
import { SAMPLED_TRAIL_LAYOUT } from '../layouts/sampledTrailLayout';
import { SAMPLED_TRAIL_VERTEX_LAYOUT } from '../layouts/sampledTrailVertexLayout';

export function sampledTrailPipeline(opts: SampledTrailPipelineOptions): RenderPipelineSpec {
  return {
    label: 'sampled-trail-pipeline',
    layout: [SAMPLED_TRAIL_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: SAMPLED_TRAIL_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}
