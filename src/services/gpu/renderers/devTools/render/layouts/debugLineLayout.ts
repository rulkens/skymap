import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const DEBUG_LINE_LAYOUT = bindGroupLayoutSpec('debug-line-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);
