import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidVelocity.wesl?static';
import { FLUID_VELOCITY_LAYOUT } from '../layouts/fluidVelocityLayout';

export function fluidVelocityPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapFluidVelocityPipe',
    layout: [FLUID_VELOCITY_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}
