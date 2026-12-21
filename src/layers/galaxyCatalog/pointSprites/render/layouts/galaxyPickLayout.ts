import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** `@group(0)` of the pick pipeline: the pick frame's own uniforms. */
export const GALAXY_PICK_LAYOUT = bindGroupLayoutSpec('pick-bgl-group0', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);
