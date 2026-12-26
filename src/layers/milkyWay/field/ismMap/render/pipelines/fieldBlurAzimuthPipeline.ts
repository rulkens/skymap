import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationField.wesl?static';
import { FIELD_BLUR_AZIMUTH_LAYOUT } from '../layouts/fieldBlurAzimuthLayout';

export function fieldBlurAzimuthPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapOrientationFieldBlurAzimuthPipe',
    layout: [FIELD_BLUR_AZIMUTH_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csBlurAzimuth' },
  };
}
