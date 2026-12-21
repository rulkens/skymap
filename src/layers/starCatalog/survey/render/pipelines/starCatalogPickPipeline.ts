/** The survey's r32uint pick pipeline: the draw's vertex stage, depth-tested so the nearest star wins a pixel. */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StarCatalogPickPipelineOptions } from '../../@types/StarCatalogPickPipelineOptions';
import VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import PICK_FRAGMENT from '../../../../../services/gpu/shaders/starCatalog/pickFragment.wesl?static';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { STAR_CATALOG_PIPELINE_LAYOUT } from '../layouts/starCatalogPipelineLayout';

export function starCatalogPickPipeline(opts: StarCatalogPickPipelineOptions): RenderPipelineSpec {
  return {
    label: 'star-catalog-pick-pipeline',
    layout: STAR_CATALOG_PIPELINE_LAYOUT,
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: PICK_FRAGMENT,
      entryPoint: 'fsPick',
      targets: [{ format: 'r32uint' }], // no blend: the last-written fragment's packed id wins
    },
    primitive: { topology: 'triangle-list' },
    depthStencil: {
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
