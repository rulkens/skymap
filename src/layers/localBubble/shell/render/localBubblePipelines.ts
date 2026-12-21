/**
 * localBubblePipelines — the shell pipeline as data, one per mesh dtype: the
 * vertex format is the dtype's own, so the factory compiles every variant up front.
 */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import shellCode from '../../../../services/gpu/shaders/localBubble/shell.wesl?static';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import type { ShellMeshDtype } from '../../@types/ShellMeshDtype';
import { BYTES_PER_COMPONENT, COMPONENTS_PER_VERTEX } from '../data/shellMeshFormat';
import { SHELL_VERTEX_FORMAT } from '../data/shellVertexFormats';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const SHELL: ShaderSource = { label: 'local-bubble.shell', code: shellCode };

export const LOCAL_BUBBLE_UNIFORMS_LAYOUT = bindGroupLayoutSpec('local-bubble-bgl-uniforms', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export function localBubblePipeline(
  dtype: ShellMeshDtype,
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  const stride = BYTES_PER_COMPONENT[dtype] * COMPONENTS_PER_VERTEX;
  return {
    label: `local-bubble-pipeline-${dtype}`,
    layout: [LOCAL_BUBBLE_UNIFORMS_LAYOUT],
    vertex: {
      module: SHELL,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: stride,
          attributes: [{ shaderLocation: 0, offset: 0, format: SHELL_VERTEX_FORMAT[dtype] }],
        },
        {
          arrayStride: stride,
          attributes: [{ shaderLocation: 1, offset: 0, format: SHELL_VERTEX_FORMAT[dtype] }],
        },
      ],
    },
    fragment: {
      module: SHELL,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}
