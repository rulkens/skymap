import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { EARTH_MAP_KINDS } from '../../data/earthMapKinds';

/** Binding 0 uniforms, 1 sampler, then one texture per map kind: the `mapLayers` contract. */
export const EARTH_LAYOUT = bindGroupLayoutSpec('earth-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  ...Object.values(EARTH_MAP_KINDS).map(({ binding }) => ({
    binding,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float' as const },
  })),
]);
