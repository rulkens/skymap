import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** Just io.wesl's camera uniform: the quads are placed from the instance buffer alone. */
export const BUBBLE_PRESENT_LAYOUT = bindGroupLayoutSpec('galaxy-bubble-present-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);
