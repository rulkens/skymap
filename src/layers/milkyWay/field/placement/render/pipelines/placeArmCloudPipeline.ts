import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/placeArmCloud.wesl?static';
import { PLACE_ARM_CLOUD_LAYOUT } from '../layouts/placeArmCloudLayout';

export function placeArmCloudPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:placeArmCloudPipe',
    layout: [PLACE_ARM_CLOUD_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}
