/**
 * lightTimePipelines — the light-time spheres' pipeline as data.
 */

import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import VERTEX from '../../../../services/gpu/shaders/lightTime/vertex.wesl?static';
import FRAGMENT from '../../../../services/gpu/shaders/lightTime/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const LIGHT_TIME_UNIFORMS_LAYOUT = bindGroupLayoutSpec('lightTime-bgl-uniforms', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export const lightTimePipeline = specFamily(function lightTimePipeline(
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label: 'lightTime-pipeline',
    layout: [LIGHT_TIME_UNIFORMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
});
