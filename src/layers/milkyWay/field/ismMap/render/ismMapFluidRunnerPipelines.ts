/** The fluid ISM-map kernels as data: velocity, step, pack. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

import ismMapFluidVelocityWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidVelocity.wesl?static';
import ismMapFluidStepWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidStep.wesl?static';
import ismMapFluidPackWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidPack.wesl?static';

const VELOCITY: ShaderSource = {
  label: 'galaxy:ismMapFluidVelocity',
  code: ismMapFluidVelocityWgsl,
};
const STEP: ShaderSource = { label: 'galaxy:ismMapFluidStep', code: ismMapFluidStepWgsl };
const PACK: ShaderSource = { label: 'galaxy:ismMapFluidPack', code: ismMapFluidPackWgsl };

const CS = GPUShaderStage.COMPUTE;
// Every texture read here is textureLoad only, hence unfilterable-float.
const loaded = (binding: number): GPUBindGroupLayoutEntry => ({
  binding,
  visibility: CS,
  texture: { sampleType: 'unfilterable-float' },
});
const written = (binding: number, format: GPUTextureFormat): GPUBindGroupLayoutEntry => ({
  binding,
  visibility: CS,
  storageTexture: { access: 'write-only', format, viewDimension: '2d' },
});

export const FLUID_VELOCITY_LAYOUT = bindGroupLayoutSpec('ism-map-fluid-velocity-bgl', [
  bufferEntry(0, CS, 'uniform'),
  loaded(1),
  bufferEntry(2, CS, 'uniform'),
  bufferEntry(3, CS, 'read-only-storage'),
  loaded(4),
  written(5, 'rgba16float'),
  written(6, 'rg32float'),
]);
export const FLUID_STEP_LAYOUT = bindGroupLayoutSpec('ism-map-fluid-step-bgl', [
  bufferEntry(0, CS, 'uniform'),
  loaded(1),
  written(2, 'rgba16float'),
  bufferEntry(3, CS, 'uniform'),
  loaded(4),
  loaded(5),
]);
export const FLUID_PACK_LAYOUT = bindGroupLayoutSpec('ism-map-fluid-pack-bgl', [
  loaded(0),
  written(1, 'rgba16float'),
]);

export const FLUID_VELOCITY_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapFluidVelocityPipe',
  layout: [FLUID_VELOCITY_LAYOUT],
  compute: { module: VELOCITY, entryPoint: 'cs' },
};
export const FLUID_STEP_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapFluidStepPipe',
  layout: [FLUID_STEP_LAYOUT],
  compute: { module: STEP, entryPoint: 'cs' },
};
export const FLUID_PACK_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapFluidPackPipe',
  layout: [FLUID_PACK_LAYOUT],
  compute: { module: PACK, entryPoint: 'cs' },
};
