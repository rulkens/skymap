import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** VERTEX-only on every entry: the ribbon folds `intensity` into the vertex stage (see `flow/vertex.wesl`). */
export const FLOW_RENDER_LAYOUT = bindGroupLayoutSpec('flow-render-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(2, GPUShaderStage.VERTEX, 'read-only-storage'),
]);
