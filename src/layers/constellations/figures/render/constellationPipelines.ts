/**
 * constellationPipelines — the figure overlay's pipeline as data.
 */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import vsCode from '../../../../services/gpu/shaders/constellations/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/constellations/fragment.wesl?static';
import { FADE_UNIFORMS_LAYOUT } from '../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { UNIT_QUAD_VERTEX_LAYOUT } from '../../../../services/gpu/lib/unitQuad';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { FLOATS_PER_SEGMENT } from './buildConstellationInstances';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'constellations.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'constellations.fragment', code: fsCode };

export const CONSTELLATION_UNIFORMS_LAYOUT = bindGroupLayoutSpec('constellations-bgl-uniforms', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export function constellationPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'constellations-pipeline',
    layout: [CONSTELLATION_UNIFORMS_LAYOUT, FADE_UNIFORMS_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        // Per-quad-vertex: the shared unit-quad UV at location 0.
        UNIT_QUAD_VERTEX_LAYOUT,
        // Per-instance: aWorld + aAppMag + bWorld + bAppMag (32-byte stride).
        {
          arrayStride: FLOATS_PER_SEGMENT * 4,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 1, offset: 0, format: 'float32x3' }, // aWorld
            { shaderLocation: 2, offset: 12, format: 'float32' }, // aAppMag
            { shaderLocation: 3, offset: 16, format: 'float32x3' }, // bWorld
            { shaderLocation: 4, offset: 28, format: 'float32' }, // bAppMag
          ],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // Additive: figure lines glow over the starfield without occluding it.
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
    // No depth attachment: the HDR pass is depthless additive.
  };
}
