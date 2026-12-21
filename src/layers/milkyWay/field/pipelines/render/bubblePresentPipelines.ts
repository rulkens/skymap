/** The bubble-view overlay's pipeline as data; the format varies with the host's HDR target. */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { BUBBLE_RECORD_FLOATS } from '../../render/packBubbleInstances';

import bubblePresentVsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/bubblePresent/vertex.wesl?static';
import bubblePresentFsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/bubblePresent/fragment.wesl?static';

const BUBBLE_PRESENT_VS: ShaderSource = {
  label: 'galaxy:bubblePresent.vertex',
  code: bubblePresentVsWgsl,
};
const BUBBLE_PRESENT_FS: ShaderSource = {
  label: 'galaxy:bubblePresent.fragment',
  code: bubblePresentFsWgsl,
};

export function bubblePresentPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:bubblePresentPipe',
    layout: 'auto',
    vertex: {
      module: BUBBLE_PRESENT_VS,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: BUBBLE_RECORD_FLOATS * 4,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x4' },
            { shaderLocation: 1, offset: 16, format: 'float32' },
          ],
        },
      ],
    },
    fragment: {
      module: BUBBLE_PRESENT_FS,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
