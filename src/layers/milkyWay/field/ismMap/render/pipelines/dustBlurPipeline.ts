import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustBlur.wesl?static';
import { DUST_BLUR_LAYOUT } from '../layouts/dustBlurLayout';

export function dustBlurPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapDustBlurPipe',
    layout: [DUST_BLUR_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}
