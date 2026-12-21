/**
 * filamentPipelines — the filament renderer's pipeline as data.
 */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import VERTEX from '../../../../services/gpu/shaders/filaments/vertex.wesl?static';
import FRAGMENT from '../../../../services/gpu/shaders/filaments/fragment.wesl?static';
import { FADE_UNIFORMS_LAYOUT } from '../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { UNIT_QUAD_VERTEX_LAYOUT } from '../../../../services/gpu/lib/unitQuad';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { FLOATS_PER_SEGMENT } from './buildSegmentInstances';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';

export const FILAMENT_UNIFORMS_LAYOUT = bindGroupLayoutSpec('filaments-bgl-uniforms', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export const filamentPipeline = specFamily(function filamentPipeline(
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label: 'filaments-pipeline',
    layout: [FILAMENT_UNIFORMS_LAYOUT, FADE_UNIFORMS_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        // Per-quad-vertex: uv vec2
        UNIT_QUAD_VERTEX_LAYOUT,
        // Per-instance: startxyz + startDensity + endxyz + endDensity
        {
          arrayStride: FLOATS_PER_SEGMENT * 4,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 1, offset: 0, format: 'float32x3' }, // startPos
            { shaderLocation: 2, offset: 12, format: 'float32' }, // startDensity
            { shaderLocation: 3, offset: 16, format: 'float32x3' }, // endPos
            { shaderLocation: 4, offset: 28, format: 'float32' }, // endDensity
          ],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // Additive: filaments glow over the scene without occluding the point cloud.
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
    // No depth attachment: the HDR pass has none.
  };
});
