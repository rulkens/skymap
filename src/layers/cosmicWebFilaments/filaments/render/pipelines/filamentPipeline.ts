/** filamentPipeline: additive, so the ridges glow over the scene without occluding the point cloud; no depth (the HDR pass has none). */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { FilamentRendererOptions } from '../../@types/FilamentRendererOptions';
import VERTEX from '../../../../../services/gpu/shaders/filaments/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/filaments/fragment.wesl?static';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { FILAMENT_LAYOUT } from '../layouts/filamentLayout';
import { FILAMENT_VERTEX_LAYOUT } from '../layouts/filamentVertexLayout';

export function filamentPipeline(opts: FilamentRendererOptions): RenderPipelineSpec {
  return {
    label: 'filaments-pipeline',
    layout: [FILAMENT_LAYOUT, FADE_UNIFORMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: FILAMENT_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
