/**
 * galaxyPickPipeline: the point-sprite pick pipeline. Groups 1-3 are the colour pipeline's layouts,
 * so its bind groups work in either. The front-most point wins per pixel (the visual pass omits
 * depth so additive halos overlap; picking needs a single claim).
 */

import VERTEX from '../../../../../services/gpu/shaders/galaxyCatalog/points/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/galaxyCatalog/points/pickFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { GalaxyPickPipelineOptions } from '../../@types/GalaxyPickPipelineOptions';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { SOURCE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/sourceUniforms';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/focusUniforms';
import { GALAXY_POINT_VERTEX_LAYOUT } from '../layouts/galaxyPointInstanceLayout';
import { GALAXY_PICK_LAYOUT } from '../layouts/galaxyPickLayout';

export function galaxyPickPipeline(opts: GalaxyPickPipelineOptions): RenderPipelineSpec {
  return {
    label: 'pick-pipeline',
    layout: [
      GALAXY_PICK_LAYOUT,
      FADE_UNIFORMS_LAYOUT,
      SOURCE_UNIFORMS_LAYOUT,
      FOCUS_UNIFORMS_LAYOUT,
    ],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: [GALAXY_POINT_VERTEX_LAYOUT] },
    // r32uint takes no blend; the depth test resolves overlapping fragments instead.
    fragment: { module: FRAGMENT, entryPoint: 'fsPick', targets: [{ format: 'r32uint' }] },
    primitive: { topology: 'triangle-list' },
    // `depthWriteEnabled` must be true or every fragment passes.
    depthStencil: {
      format: 'depth24plus',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
