import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidPack.wesl?static';
import { FLUID_PACK_LAYOUT } from '../layouts/fluidPackLayout';

export function fluidPackPipeline(): ComputePipelineSpec {
  return {
    label: 'galaxy:ismMapFluidPackPipe',
    layout: [FLUID_PACK_LAYOUT],
    compute: { module: SHADER, entryPoint: 'cs' },
  };
}
