import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** `@group(0)` of the visual and pick pipelines: the camera uniforms. VERTEX | FRAGMENT though only the vertex stage reads them, so both pipelines share one layout. */
export const PROCEDURAL_DISK_LAYOUT = bindGroupLayoutSpec('proceduralDisks-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);
