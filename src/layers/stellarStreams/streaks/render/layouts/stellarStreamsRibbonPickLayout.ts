import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const STELLAR_STREAMS_RIBBON_PICK_LAYOUT = bindGroupLayoutSpec(
  'stellar-streams-ribbon-pick-bgl',
  [bufferEntry(0, GPUShaderStage.VERTEX, 'uniform')],
);
