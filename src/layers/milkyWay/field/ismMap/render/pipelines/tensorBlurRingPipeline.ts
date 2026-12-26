import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationTensorBlur.wesl?static';
import { TENSOR_BLUR_LAYOUT } from '../layouts/tensorBlurLayout';

export function tensorBlurRingPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapOrientationTensorBlurRingPipe',
    layout: [TENSOR_BLUR_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csBlurRing' },
  };
}
