/** The ISM-map output's passes as data: dust blur, cartesian re-bake and the present overlay. */
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';

import ismMapPresentWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapPresent.wesl?static';
import ismMapDustBlurWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustBlur.wesl?static';
import ismMapCartesianBakeWgsl from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapCartesianBake.wesl?static';

const DUST_BLUR: ShaderSource = { label: 'galaxy:ismMapDustBlur', code: ismMapDustBlurWgsl };
const CARTESIAN_BAKE: ShaderSource = {
  label: 'galaxy:ismMapCartesianBake',
  code: ismMapCartesianBakeWgsl,
};
const PRESENT: ShaderSource = { label: 'galaxy:ismMapPresent', code: ismMapPresentWgsl };

const CS = GPUShaderStage.COMPUTE;
const WRITE_RGBA16F: GPUBindGroupLayoutEntry = {
  binding: 1,
  visibility: CS,
  storageTexture: { access: 'write-only', format: 'rgba16float', viewDimension: '2d' },
};

export const DUST_BLUR_LAYOUT = bindGroupLayoutSpec('ism-map-dust-blur-bgl', [
  { binding: 0, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
  WRITE_RGBA16F,
]);
export const CARTESIAN_BAKE_LAYOUT = bindGroupLayoutSpec('ism-map-cartesian-bake-bgl', [
  { binding: 0, visibility: CS, texture: { sampleType: 'float' } },
  { binding: 1, visibility: CS, texture: { sampleType: 'float' } },
  { binding: 2, visibility: CS, sampler: { type: 'filtering' } },
  bufferEntry(3, CS, 'uniform'),
  { ...WRITE_RGBA16F, binding: 4 },
]);
/** Binding 0 is io.wesl's camera uniform, read by the fragment stage only. */
export const ISM_MAP_PRESENT_LAYOUT = bindGroupLayoutSpec('ism-map-present-bgl', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  bufferEntry(3, GPUShaderStage.FRAGMENT, 'uniform'),
  bufferEntry(4, GPUShaderStage.FRAGMENT, 'read-only-storage'),
]);

export const DUST_BLUR_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapDustBlurPipe',
  layout: [DUST_BLUR_LAYOUT],
  compute: { module: DUST_BLUR, entryPoint: 'cs' },
};
export const CARTESIAN_BAKE_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:ismMapCartesianBakePipe',
  layout: [CARTESIAN_BAKE_LAYOUT],
  compute: { module: CARTESIAN_BAKE, entryPoint: 'cs' },
};

export function ismMapPresentPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:ismMapPresentPipe',
    layout: [ISM_MAP_PRESENT_LAYOUT],
    vertex: { module: PRESENT, entryPoint: 'vs' },
    // Additive, not a bare overwrite: this pass draws straight into the scene
    // pass's `sceneTex`, which already carries any background extras' sprite
    // glow by the time this draw runs — a replace blend would erase them under
    // the diagnostic. Against a freshly-cleared target the two are identical,
    // so this is a strict fix, not a behaviour trade.
    fragment: {
      module: PRESENT,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
