import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const LABEL_PICK_LAYOUT = bindGroupLayoutSpec('label-pick-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);
