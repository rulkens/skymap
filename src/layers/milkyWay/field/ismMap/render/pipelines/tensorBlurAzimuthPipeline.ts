import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationTensorBlur.wesl?static';
import { TENSOR_BLUR_LAYOUT } from '../layouts/tensorBlurLayout';

export function tensorBlurAzimuthPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapOrientationTensorBlurAzimuthPipe',
    layout: [TENSOR_BLUR_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csBlurAzimuth' },
  };
}
