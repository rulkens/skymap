import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapCartesianBake.wesl?static';
import { CARTESIAN_BAKE_LAYOUT } from '../layouts/cartesianBakeLayout';

export function cartesianBakePipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapCartesianBakePipe',
    layout: [CARTESIAN_BAKE_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}
