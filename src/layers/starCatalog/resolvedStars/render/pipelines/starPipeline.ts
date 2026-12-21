/**
 * starPipeline: the resolved-star sphere, `earthPipeline`'s depth profile (depth write, CCW front,
 * back-face cull) blended straight-alpha OVER so a sphere can fade with its catalog; at opacity 1
 * that is the opaque replace.
 */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StarPipelineOptions } from '../../@types/StarPipelineOptions';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import VERTEX from '../../../../../services/gpu/shaders/bodies/star/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/star/fragment.wesl?static';
import { STAR_LAYOUT } from '../layouts/starLayout';
import { STAR_VERTEX_LAYOUT } from '../layouts/starVertexLayout';

export function starPipeline(opts: StarPipelineOptions): RenderPipelineSpec {
  return {
    label: 'star-pipeline',
    layout: [STAR_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: STAR_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: opts.targetFormat,
          // The factors `cloudShellRenderer` uses.
          blend: {
            color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
            alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          },
        },
      ],
    },
    primitive: { topology: 'triangle-list', frontFace: 'ccw', cullMode: 'back' },
    depthStencil: {
      format: opts.depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
