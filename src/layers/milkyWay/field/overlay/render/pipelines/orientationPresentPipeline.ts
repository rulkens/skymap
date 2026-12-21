import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { ADDITIVE_BLEND } from '../../../../../../services/gpu/lib/blendStates';
import PRESENT from '../../../../../../services/gpu/shaders/milkyWay/ismMap/orientationPresent.wesl?static';
import { ORIENTATION_PRESENT_LAYOUT } from '../layouts/orientationPresentLayout';

export function orientationPresentPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:orientationPresentPipe',
    layout: [ORIENTATION_PRESENT_LAYOUT],
    vertex: { module: PRESENT, entryPoint: 'vs' },
    fragment: {
      module: PRESENT,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
