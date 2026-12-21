import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const BODY_GLINT_LAYOUT = bindGroupLayoutSpec('body-glints-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);
