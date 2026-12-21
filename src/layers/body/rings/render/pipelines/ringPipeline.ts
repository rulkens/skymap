/** ringPipeline: the ring's one translucent pipeline, two-sided, depth-tested against the planet and never written. */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RingRendererOptions } from '../../@types/RingRendererOptions';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import VERTEX from '../../../../../services/gpu/shaders/bodies/ring/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/ring/fragment.wesl?static';
import { RING_LAYOUT } from '../layouts/ringLayout';
import { RING_VERTEX_LAYOUT } from '../layouts/ringVertexLayout';

export function ringPipeline(opts: RingRendererOptions): RenderPipelineSpec {
  return {
    label: 'ring-pipeline',
    layout: [RING_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: RING_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: opts.targetFormat,
          // Premultiplied OVER: the fragment premultiplies its reflected colour by coverage
          // itself (see its header), hence 'one', not 'src-alpha'.
          blend: {
            color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
            alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          },
        },
      ],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: {
      format: opts.depthFormat,
      depthWriteEnabled: false,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
