import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const MESH_SHADOW_LAYOUT = bindGroupLayoutSpec('meshBody-shadow-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);
