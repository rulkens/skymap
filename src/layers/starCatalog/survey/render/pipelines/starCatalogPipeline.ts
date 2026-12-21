/** One survey draw pipeline: additive points, no `depthStencil` (neither the hdr nor the star-aggregates target has depth). */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StarCatalogPipelineOptions } from '../../@types/StarCatalogPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/starCatalog/fragment.wesl?static';
import { STAR_CATALOG_PIPELINE_LAYOUT } from '../layouts/starCatalogPipelineLayout';

export function starCatalogPipeline(opts: StarCatalogPipelineOptions): RenderPipelineSpec {
  return {
    label: opts.label,
    layout: STAR_CATALOG_PIPELINE_LAYOUT,
    vertex: { module: VERTEX, entryPoint: 'vs' }, // records vertex-pulled, no vertex buffers
    fragment: {
      module: FRAGMENT,
      entryPoint: opts.entryPoint,
      // One/one additive on premultiplied output: overlapping stars brighten.
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    // Three vertices per instanced circumscribing-triangle billboard.
    primitive: { topology: 'triangle-list' },
  };
}
