/** constellationPipeline: additive, so the lines glow over the starfield without occluding it; no depth (the HDR pass is depthless). */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ConstellationRendererOptions } from '../../@types/ConstellationRendererOptions';
import VERTEX from '../../../../../services/gpu/shaders/constellations/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/constellations/fragment.wesl?static';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { CONSTELLATION_LAYOUT } from '../layouts/constellationLayout';
import { CONSTELLATION_VERTEX_LAYOUT } from '../layouts/constellationVertexLayout';

export function constellationPipeline(opts: ConstellationRendererOptions): RenderPipelineSpec {
  return {
    label: 'constellations-pipeline',
    layout: [CONSTELLATION_LAYOUT, FADE_UNIFORMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: CONSTELLATION_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
