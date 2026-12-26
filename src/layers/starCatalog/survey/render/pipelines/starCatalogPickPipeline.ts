import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { StarCatalogPickPipelineOptions } from '../../@types/StarCatalogPickPipelineOptions';
import VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import PICK_FRAGMENT from '../../../../../services/gpu/shaders/starCatalog/pickFragment.wesl?static';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { STAR_CATALOG_PIPELINE_LAYOUT } from '../layouts/starCatalogPipelineLayout';

/** The survey's r32uint pick pipeline: the draw's plain vertex stage (a pick view samples no dust row), depth-tested so the nearest star wins a pixel. */
export function starCatalogPickPipeline(opts: StarCatalogPickPipelineOptions): RenderPipelineSpec {
  return {
    label: 'star-catalog-pick-pipeline',
    layout: STAR_CATALOG_PIPELINE_LAYOUT.plain,
    vertex: { module: VERTEX, entryPoint: 'vsPlain' },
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
