/** The orientation chain as data: the present overlay and six structure-tensor kernels. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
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

function stage(label: string, module: ShaderSource, entryPoint: string): ComputePipelineSpec {
  return { label, layout: 'auto', compute: { module, entryPoint } };
}

export const FIELD_BLUR_AZIMUTH_PIPELINE = stage(
  'galaxy:ismMapOrientationFieldBlurAzimuthPipe',
  FIELD,
  'csBlurAzimuth',
);
export const FIELD_BLUR_RING_PIPELINE = stage(
  'galaxy:ismMapOrientationFieldBlurRingPipe',
  FIELD,
  'csBlurRing',
);
export const TENSOR_PIPELINE = stage('galaxy:ismMapOrientationTensorPipe', TENSOR, 'cs');
export const TENSOR_BLUR_AZIMUTH_PIPELINE = stage(
  'galaxy:ismMapOrientationTensorBlurAzimuthPipe',
  TENSOR_BLUR,
  'csBlurAzimuth',
);
export const TENSOR_BLUR_RING_PIPELINE = stage(
  'galaxy:ismMapOrientationTensorBlurRingPipe',
  TENSOR_BLUR,
  'csBlurRing',
);
export const COHERENCE_PIPELINE = stage('galaxy:ismMapOrientationCoherencePipe', COHERENCE, 'cs');

export function orientationPresentPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:orientationPresentPipe',
    layout: 'auto',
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
