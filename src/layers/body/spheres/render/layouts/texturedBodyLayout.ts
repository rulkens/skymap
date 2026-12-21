import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { TEXTURED_BODY_MAP_KINDS } from '../../data/texturedBodyMapKinds.constants';

/** Binding 0 uniforms, 1 sampler, then one texture per map kind: the `mapLayers` contract. */
export const TEXTURED_BODY_LAYOUT = bindGroupLayoutSpec('texturedBody-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  ...Object.values(TEXTURED_BODY_MAP_KINDS).map(({ binding }) => ({
    binding,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float' as const },
  })),
]);
