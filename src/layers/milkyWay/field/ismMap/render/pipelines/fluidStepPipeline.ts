import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidStep.wesl?static';
import { FLUID_STEP_LAYOUT } from '../layouts/fluidStepLayout';

export function fluidStepPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapFluidStepPipe',
    layout: [FLUID_STEP_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}
