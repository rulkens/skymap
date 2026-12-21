/** stellarStreamsPipeline: additive streak billboards, a triangle strip per particle. */

import VERTEX from '../../../../../services/gpu/shaders/stellarStreams/streaks/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/stellarStreams/streaks/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StellarStreamsRendererOptions } from '../../@types/StellarStreamsRendererOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { STELLAR_STREAMS_LAYOUT } from '../layouts/stellarStreamsLayout';
import { STELLAR_STREAMS_VERTEX_LAYOUT } from '../layouts/stellarStreamsVertexLayout';

export function stellarStreamsPipeline(opts: StellarStreamsRendererOptions): RenderPipelineSpec {
  return {
    label: 'stellar-streams-pipeline',
    layout: [STELLAR_STREAMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: STELLAR_STREAMS_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-strip' },
  };
}
