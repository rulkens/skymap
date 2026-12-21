/** The four GPU placement kernels as data; each has one module and one `cs` entry point. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { BindGroupLayoutSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

import placeArmCloudWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/placeArmCloud.wesl?static';
import placeArmSpurCloudWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/placeArmSpurCloud.wesl?static';
import placeDigVeilWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/placeDigVeil.wesl?static';
import placeDustWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/placeDust.wesl?static';

const CS = GPUShaderStage.COMPUTE;
const loadedTexture = (binding: number): GPUBindGroupLayoutEntry => ({
  binding,
  visibility: CS,
  texture: { sampleType: 'unfilterable-float' },
});

/** Bindings 2 and 4 are dead pass-throughs for a shared function's fixed signature; the shader still declares them. */
export const PLACE_ARM_CLOUD_LAYOUT = bindGroupLayoutSpec('ism-map-place-arm-cloud-bgl', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'read-only-storage'),
  loadedTexture(2),
  bufferEntry(3, CS, 'storage'),
  bufferEntry(4, CS, 'read-only-storage'),
  bufferEntry(5, CS, 'storage'),
]);
export const PLACE_ARM_SPUR_CLOUD_LAYOUT = bindGroupLayoutSpec('ism-map-place-spur-cloud-bgl', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'read-only-storage'),
  bufferEntry(2, CS, 'storage'),
  bufferEntry(3, CS, 'storage'),
]);
export const PLACE_DIG_VEIL_LAYOUT = bindGroupLayoutSpec('ism-map-place-dig-veil-bgl', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'read-only-storage'),
  bufferEntry(2, CS, 'storage'),
]);
export const PLACE_DUST_LAYOUT = bindGroupLayoutSpec('ism-map-place-dust-bgl', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'read-only-storage'),
  bufferEntry(2, CS, 'read-only-storage'),
  loadedTexture(3),
  loadedTexture(4),
  bufferEntry(5, CS, 'storage'),
  bufferEntry(6, CS, 'storage'),
]);

function placePipeline(
  name: string,
  layout: BindGroupLayoutSpec,
  code: string,
): ComputePipelineSpec {
  const shader: ShaderSource = { label: `galaxy:${name}`, code };
  return {
    label: `galaxy:${name}Pipe`,
    layout: [layout],
    compute: { module: shader, entryPoint: 'cs' },
  };
}

export const PLACE_ARM_CLOUD_PIPELINE = placePipeline(
  'placeArmCloud',
  PLACE_ARM_CLOUD_LAYOUT,
  placeArmCloudWgsl,
);
export const PLACE_ARM_SPUR_CLOUD_PIPELINE = placePipeline(
  'placeArmSpurCloud',
  PLACE_ARM_SPUR_CLOUD_LAYOUT,
  placeArmSpurCloudWgsl,
);
export const PLACE_DIG_VEIL_PIPELINE = placePipeline(
  'placeDigVeil',
  PLACE_DIG_VEIL_LAYOUT,
  placeDigVeilWgsl,
);
export const PLACE_DUST_PIPELINE = placePipeline('placeDust', PLACE_DUST_LAYOUT, placeDustWgsl);
