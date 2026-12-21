import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/placeDust.wesl?static';
import { PLACE_DUST_LAYOUT } from '../layouts/placeDustLayout';

export function placeDustPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:placeDustPipe',
    layout: [PLACE_DUST_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}
