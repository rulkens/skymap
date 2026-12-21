/** galaxyPointPipeline: the galaxy point-sprite colour pipeline, additive into the HDR target. */

import VERTEX from '../../../../../services/gpu/shaders/galaxyCatalog/points/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/galaxyCatalog/points/colorFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { GalaxyPointPipelineOptions } from '../../@types/GalaxyPointPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { SOURCE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/sourceUniforms';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/focusUniforms';
import { GALAXY_POINT_VERTEX_LAYOUT } from '../layouts/galaxyPointInstanceLayout';
import { GALAXY_POINT_LAYOUT } from '../layouts/galaxyPointLayout';

export function galaxyPointPipeline(opts: GalaxyPointPipelineOptions): RenderPipelineSpec {
  return {
    label: 'points-pipeline',
    layout: [
      GALAXY_POINT_LAYOUT,
      FADE_UNIFORMS_LAYOUT,
      SOURCE_UNIFORMS_LAYOUT,
      // One POI focused at a time, so a single shared binding, unlike the per-source fade.
      FOCUS_UNIFORMS_LAYOUT,
    ],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: [GALAXY_POINT_VERTEX_LAYOUT] },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // Additive blend so overlapping halos brighten (long-exposure style).
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
