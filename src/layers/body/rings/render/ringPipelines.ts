/** ringPipelines — the ring's bind-group layout and its one translucent pipeline. */

import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import VERTEX from '../../../../services/gpu/shaders/bodies/ring/vertex.wesl?static';
import FRAGMENT from '../../../../services/gpu/shaders/bodies/ring/fragment.wesl?static';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const RING_LAYOUT = bindGroupLayoutSpec('ring-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
]);

export const ringPipelineSpec = specFamily(function ringPipelineSpec(
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
): RenderPipelineSpec {
  return {
    label: 'ring-pipeline',
    layout: [RING_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: 12, // 3 × f32 position
          attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: targetFormat,
          // Premultiplied OVER: the fragment premultiplies its reflected colour by
          // coverage itself (see its header), hence 'one', not 'src-alpha'.
          blend: {
            color: {
              srcFactor: 'one',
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
    primitive: {
      topology: 'triangle-list',
      cullMode: 'none',
    },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: false,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
});
