import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StarCatalogPipelineOptions } from '../../@types/StarCatalogPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/starCatalog/fragment.wesl?static';
import { STAR_CATALOG_PIPELINE_LAYOUT } from '../layouts/starCatalogPipelineLayout';

/** One survey draw pipeline, extincted or plain: additive points, no `depthStencil` (neither the hdr nor the star-aggregates target has depth). */
export function starCatalogPipeline(opts: StarCatalogPipelineOptions): RenderPipelineSpec {
  return {
    label: opts.label,
    layout: STAR_CATALOG_PIPELINE_LAYOUT[opts.variant],
    vertex: { module: VERTEX, entryPoint: opts.variant === 'plain' ? 'vsPlain' : 'vs' }, // records vertex-pulled, no vertex buffers
    fragment: {
      module: FRAGMENT,
      entryPoint:
        opts.variant === 'plain' && opts.entryPoint === 'fsLinear'
          ? 'fsLinearPlain'
          : opts.entryPoint,
      // One/one additive on premultiplied output: overlapping stars brighten.
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    // Three vertices per instanced circumscribing-triangle billboard.
    primitive: { topology: 'triangle-list' },
  };
}
