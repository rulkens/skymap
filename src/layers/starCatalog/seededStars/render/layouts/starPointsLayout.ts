import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const STAR_POINTS_LAYOUT = bindGroupLayoutSpec('star-points-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);
