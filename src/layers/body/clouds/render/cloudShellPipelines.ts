/** cloudShellPipelines — the shell's bind-group layout and its outside/inside cull variants. */

import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import vsCode from '../../../../services/gpu/shaders/bodies/cloudShell/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/bodies/cloudShell/fragment.wesl?static';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'cloudShell.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'cloudShell.fragment', code: fsCode };

export const CLOUD_SHELL_LAYOUT = bindGroupLayoutSpec('cloudShell-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
]);

/** `'back'` is the outside pipeline, `'front'` the inside one. */
export function cloudShellPipelineSpec(
  cullMode: 'back' | 'front',
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
): RenderPipelineSpec {
  return {
    label: cullMode === 'back' ? 'cloudShell-pipeline-outside' : 'cloudShell-pipeline-inside',
    layout: [CLOUD_SHELL_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: 12, // 3 × f32 position
          attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
        },
        {
          arrayStride: 8, // 2 × f32 uv
          attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x2' }],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: targetFormat,
          blend: {
            color: {
              srcFactor: 'src-alpha',
              dstFactor: 'one-minus-src-alpha',
              operation: 'add',
            },
            alpha: {
              srcFactor: 'one',
              dstFactor: 'one-minus-src-alpha',
              operation: 'add',
            },
          },
        },
      ],
    },
    primitive: { topology: 'triangle-list', frontFace: 'ccw', cullMode },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: false,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}
