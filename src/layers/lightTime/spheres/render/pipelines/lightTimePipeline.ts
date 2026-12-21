/** lightTimePipeline: the spheres' one additive pipeline; no vertex buffers, the quad is built from `vertex_index`. */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { LightTimeSpheresRendererOptions } from '../../@types/LightTimeSpheresRendererOptions';
import VERTEX from '../../../../../services/gpu/shaders/lightTime/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/lightTime/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { LIGHT_TIME_UNIFORMS_LAYOUT } from '../layouts/lightTimeUniformsLayout';

export function lightTimePipeline(opts: LightTimeSpheresRendererOptions): RenderPipelineSpec {
  return {
    label: 'lightTime-pipeline',
    layout: [LIGHT_TIME_UNIFORMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
