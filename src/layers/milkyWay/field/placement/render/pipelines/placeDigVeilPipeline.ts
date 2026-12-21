import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/placeDigVeil.wesl?static';
import { PLACE_DIG_VEIL_LAYOUT } from '../layouts/placeDigLayout';

export function placeDigVeilPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:placeDigVeilPipe',
    layout: [PLACE_DIG_VEIL_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}
