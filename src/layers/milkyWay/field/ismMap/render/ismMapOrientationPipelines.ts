/** The orientation chain as data: the present overlay and six structure-tensor kernels. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import type { BindGroupLayoutSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';

import orientationPresentWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/orientationPresent.wesl?static';
import ismMapOrientationFieldWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationField.wesl?static';
import ismMapOrientationTensorWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationTensor.wesl?static';
import ismMapOrientationTensorBlurWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationTensorBlur.wesl?static';
import ismMapOrientationCoherenceWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationCoherence.wesl?static';

const PRESENT: ShaderSource = {
  label: 'galaxy:orientationPresent',
  code: orientationPresentWgsl,
};
const FIELD: ShaderSource = {
  label: 'galaxy:ismMapOrientationField',
  code: ismMapOrientationFieldWgsl,
};
const TENSOR: ShaderSource = {
  label: 'galaxy:ismMapOrientationTensor',
  code: ismMapOrientationTensorWgsl,
};
const TENSOR_BLUR: ShaderSource = {
  label: 'galaxy:ismMapOrientationTensorBlur',
  code: ismMapOrientationTensorBlurWgsl,
};
const COHERENCE: ShaderSource = {
  label: 'galaxy:ismMapOrientationCoherence',
  code: ismMapOrientationCoherenceWgsl,
};

const CS = GPUShaderStage.COMPUTE;
const FS = GPUShaderStage.FRAGMENT;
const LOADED_SRC = {
  binding: 0,
  visibility: CS,
  texture: { sampleType: 'unfilterable-float' },
} as const;
const storageDst = (format: GPUTextureFormat): GPUBindGroupLayoutEntry => ({
  binding: 1,
  visibility: CS,
  storageTexture: { access: 'write-only', format, viewDimension: '2d' },
});

/** Field blur along azimuth also reads the dust-pedestal uniform (binding 3); the ring pass never touches it. */
export const FIELD_BLUR_AZIMUTH_LAYOUT = bindGroupLayoutSpec('ism-map-orientation-field-az-bgl', [
  LOADED_SRC,
  storageDst('r32float'),
  bufferEntry(2, CS, 'uniform'),
  bufferEntry(3, CS, 'uniform'),
]);
export const FIELD_BLUR_RING_LAYOUT = bindGroupLayoutSpec('ism-map-orientation-field-ring-bgl', [
  LOADED_SRC,
  storageDst('r32float'),
  bufferEntry(2, CS, 'uniform'),
]);
/** The tensor kernel (grid uniform) and both tensor blurs (sigma uniform) bind the same shape. */
export const TENSOR_LAYOUT = bindGroupLayoutSpec('ism-map-orientation-tensor-bgl', [
  LOADED_SRC,
  storageDst('rgba16float'),
  bufferEntry(2, CS, 'uniform'),
]);
export const COHERENCE_LAYOUT = bindGroupLayoutSpec('ism-map-orientation-coherence-bgl', [
  LOADED_SRC,
  storageDst('rgba16float'),
]);
export const ORIENTATION_PRESENT_LAYOUT = bindGroupLayoutSpec('ism-map-orientation-present-bgl', [
  bufferEntry(0, FS, 'uniform'),
  { binding: 1, visibility: FS, texture: { sampleType: 'float' } },
  { binding: 2, visibility: FS, sampler: { type: 'filtering' } },
  bufferEntry(3, FS, 'uniform'),
]);

function stage(
  label: string,
  layout: BindGroupLayoutSpec,
  module: ShaderSource,
  entryPoint: string,
): ComputePipelineSpec {
  return { label, layout: [layout], compute: { module, entryPoint } };
}

export const FIELD_BLUR_AZIMUTH_PIPELINE = stage(
  'galaxy:ismMapOrientationFieldBlurAzimuthPipe',
  FIELD_BLUR_AZIMUTH_LAYOUT,
  FIELD,
  'csBlurAzimuth',
);
export const FIELD_BLUR_RING_PIPELINE = stage(
  'galaxy:ismMapOrientationFieldBlurRingPipe',
  FIELD_BLUR_RING_LAYOUT,
  FIELD,
  'csBlurRing',
);
export const TENSOR_PIPELINE = stage(
  'galaxy:ismMapOrientationTensorPipe',
  TENSOR_LAYOUT,
  TENSOR,
  'cs',
);
export const TENSOR_BLUR_AZIMUTH_PIPELINE = stage(
  'galaxy:ismMapOrientationTensorBlurAzimuthPipe',
  TENSOR_LAYOUT,
  TENSOR_BLUR,
  'csBlurAzimuth',
);
export const TENSOR_BLUR_RING_PIPELINE = stage(
  'galaxy:ismMapOrientationTensorBlurRingPipe',
  TENSOR_LAYOUT,
  TENSOR_BLUR,
  'csBlurRing',
);
export const COHERENCE_PIPELINE = stage(
  'galaxy:ismMapOrientationCoherencePipe',
  COHERENCE_LAYOUT,
  COHERENCE,
  'cs',
);

export function orientationPresentPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:orientationPresentPipe',
    layout: [ORIENTATION_PRESENT_LAYOUT],
    vertex: { module: PRESENT, entryPoint: 'vs' },
    // Additive into sceneTex, same reasoning as the ismMap present pass: this
    // draw must sum with whatever background extras' sprites already put there.
    fragment: {
      module: PRESENT,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
