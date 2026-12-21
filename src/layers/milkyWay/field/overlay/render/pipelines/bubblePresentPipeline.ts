import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { ADDITIVE_BLEND } from '../../../../../../services/gpu/lib/blendStates';
import BUBBLE_PRESENT_VS from '../../../../../../services/gpu/shaders/milkyWay/field/bubblePresent/vertex.wesl?static';
import BUBBLE_PRESENT_FS from '../../../../../../services/gpu/shaders/milkyWay/field/bubblePresent/fragment.wesl?static';
import { BUBBLE_PRESENT_VERTEX_LAYOUT } from '../layouts/bubblePresentVertexLayout';
import { BUBBLE_PRESENT_LAYOUT } from '../layouts/bubblePresentLayout';

export function bubblePresentPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:bubblePresentPipe',
    layout: [BUBBLE_PRESENT_LAYOUT],
    vertex: {
      module: BUBBLE_PRESENT_VS,
      entryPoint: 'vs',
      buffers: BUBBLE_PRESENT_VERTEX_LAYOUT,
    },
    fragment: {
      module: BUBBLE_PRESENT_FS,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
