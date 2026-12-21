import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationField.wesl?static';
import { FIELD_BLUR_RING_LAYOUT } from '../layouts/fieldBlurRingLayout';

export function fieldBlurRingPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapOrientationFieldBlurRingPipe',
    layout: [FIELD_BLUR_RING_LAYOUT],
    compute: { module: SHADER, entryPoint: 'csBlurRing' },
  };
}
