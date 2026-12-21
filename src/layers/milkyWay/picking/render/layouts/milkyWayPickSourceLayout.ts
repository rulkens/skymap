import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** @group(2) MilkyWayPickUniforms, read by the vertex stage. */
export const MILKY_WAY_PICK_SOURCE_LAYOUT = bindGroupLayoutSpec('milky-way-pick-source-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);
