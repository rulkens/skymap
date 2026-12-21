/** starPipelines — the resolved-star sphere pipeline (earthRenderer's depth profile, OVER-blended) as data. */

import vsCode from '../../../../services/gpu/shaders/bodies/star/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/bodies/star/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'star.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'star.fragment', code: fsCode };

/** Binding 0 is visible to both stages: the vertex stage reads `mvp`, the fragment `tint` and `opacity`. */
export const STAR_LAYOUT = bindGroupLayoutSpec('star-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

export function starPipeline(
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
): RenderPipelineSpec {
  return {
    label: 'star-pipeline',
    layout: [STAR_LAYOUT],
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
          // Straight-alpha OVER, the factors `cloudShellRenderer` uses.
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
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw', // CCW = outward-facing (matches uvSphereMesh winding)
      cullMode: 'back', // discard inward-facing (inner-surface) triangles
    },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}
