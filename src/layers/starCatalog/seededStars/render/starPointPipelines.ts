/** starPointPipelines — the seeded stars' additive, depthless point pipeline as data. */

import vsCode from '../../../../services/gpu/shaders/bodies/starPoints/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/bodies/starPoints/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'starPoints.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'starPoints.fragment', code: fsCode };

/**
 * Per-star instance record: position (f32x3) + colour (f32x3) + absMag (f32) = 7 floats, 28 bytes.
 * Must stay byte-exact with the attribute declarations in `starPoints/vertex.wesl`.
 */
export const FLOATS_PER_STAR = 7;
export const STAR_STRIDE = FLOATS_PER_STAR * 4;

export const STAR_POINTS_LAYOUT = bindGroupLayoutSpec('star-points-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);

export function starPointPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'star-points-pipeline',
    layout: [STAR_POINTS_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: STAR_STRIDE,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' }, // position
            { shaderLocation: 1, offset: 12, format: 'float32x3' }, // color
            { shaderLocation: 2, offset: 24, format: 'float32' }, // absMag
          ],
        },
      ],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: targetFormat,
          // One/one additive blend on premultiplied output — overlapping
          // stars brighten, matching the survey points' HDR convention.
          blend: ADDITIVE_BLEND,
        },
      ],
    },
    primitive: { topology: 'triangle-list' },
    // NO depthStencil: the hdr target has no depth attachment.
  };
}
