import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/placeArmSpurCloud.wesl?static';
import { PLACE_ARM_SPUR_CLOUD_LAYOUT } from '../layouts/placeSpurLayout';

export function placeSpurCloudPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:placeArmSpurCloudPipe',
    layout: [PLACE_ARM_SPUR_CLOUD_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}
