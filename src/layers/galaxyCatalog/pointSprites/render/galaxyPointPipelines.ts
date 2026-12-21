/** galaxyPointPipelines — the galaxy point-sprite colour pipeline as data. */

import VERTEX from '../../../../services/gpu/shaders/galaxyCatalog/points/vertex.wesl?static';
import FRAGMENT from '../../../../services/gpu/shaders/galaxyCatalog/points/colorFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { FADE_UNIFORMS_LAYOUT } from '../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { SOURCE_UNIFORMS_LAYOUT } from '../../../../services/gpu/bindGroupLayouts/sourceUniforms';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../../services/gpu/bindGroupLayouts/focusUniforms';
import { POINT_STRIDE, GALAXY_POINT_VERTEX_ATTRIBUTES } from './galaxyPointVertexLayout';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';

/** `@group(0)`: the per-frame uniforms, specific to this pipeline. */
export const GALAXY_POINT_LAYOUT = bindGroupLayoutSpec('points-bgl-group0', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export const galaxyPointPipeline = specFamily(function galaxyPointPipeline(
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label: 'points-pipeline',
    layout: [
      GALAXY_POINT_LAYOUT,
      FADE_UNIFORMS_LAYOUT,
      SOURCE_UNIFORMS_LAYOUT,
      // One POI focused at a time, so a single shared binding, unlike the per-source fade.
      FOCUS_UNIFORMS_LAYOUT,
    ],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: POINT_STRIDE,
          stepMode: 'instance',
          // Spread because `@webgpu/types` declares the field mutable
          // while the canonical export is readonly.
          attributes: [...GALAXY_POINT_VERTEX_ATTRIBUTES],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: targetFormat,
          // Additive blend so overlapping halos brighten (long-exposure style).
          blend: ADDITIVE_BLEND,
        },
      ],
    },
    primitive: { topology: 'triangle-list' },
  };
});
