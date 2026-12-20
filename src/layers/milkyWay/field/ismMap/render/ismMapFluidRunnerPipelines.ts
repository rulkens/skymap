/** The fluid ISM-map kernels as data: velocity, step, pack. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';

import ismMapFluidVelocityWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidVelocity.wesl?static';
import ismMapFluidStepWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidStep.wesl?static';
import ismMapFluidPackWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidPack.wesl?static';

const VELOCITY: ShaderSource = {
  label: 'galaxy:ismMapFluidVelocity',
  code: ismMapFluidVelocityWgsl,
};
const STEP: ShaderSource = { label: 'galaxy:ismMapFluidStep', code: ismMapFluidStepWgsl };
const PACK: ShaderSource = { label: 'galaxy:ismMapFluidPack', code: ismMapFluidPackWgsl };

export const FLUID_VELOCITY_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapFluidVelocityPipe',
  layout: 'auto',
  compute: { module: VELOCITY, entryPoint: 'cs' },
};
export const FLUID_STEP_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapFluidStepPipe',
  layout: 'auto',
  compute: { module: STEP, entryPoint: 'cs' },
};
export const FLUID_PACK_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapFluidPackPipe',
  layout: 'auto',
  compute: { module: PACK, entryPoint: 'cs' },
};
