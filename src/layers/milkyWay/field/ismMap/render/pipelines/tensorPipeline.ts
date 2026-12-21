import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationTensor.wesl?static';
import { TENSOR_LAYOUT } from '../layouts/tensorLayout';

export function tensorPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapOrientationTensorPipe',
    layout: [TENSOR_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}
