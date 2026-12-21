import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** Binding 0 is visible to both stages: the vertex stage reads `mvp`, the fragment `tint` and `opacity`. */
export const STAR_LAYOUT = bindGroupLayoutSpec('star-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);
