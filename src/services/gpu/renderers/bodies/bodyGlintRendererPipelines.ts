import vsCode from '../../shaders/bodies/bodyGlint/vertex.wesl?static';
import fsCode from '../../shaders/bodies/bodyGlint/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../lib/blendStates';
import { BODY_GLINT_INSTANCE_FLOATS } from '../../../../data/rendering/bodyGlintInstanceFloats';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const BODY_GLINT_STRIDE = BODY_GLINT_INSTANCE_FLOATS * 4; // 28 bytes

const VERTEX: ShaderSource = { label: 'bodyGlint.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'bodyGlint.fragment', code: fsCode };

export const BODY_GLINT_LAYOUT = bindGroupLayoutSpec('body-glints-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);

export function bodyGlintPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'body-glints-pipeline',
    layout: [BODY_GLINT_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: BODY_GLINT_STRIDE,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' }, // position
            { shaderLocation: 1, offset: 12, format: 'float32x3' }, // color
            { shaderLocation: 2, offset: 24, format: 'float32' }, // brightness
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
          // One/one additive blend on premultiplied output — overlapping glints
          // brighten, matching the star points' HDR convention.
          blend: ADDITIVE_BLEND,
        },
      ],
    },
    primitive: { topology: 'triangle-list' },
    // NO depthStencil: the hdr target has no depth attachment.
  };
}
