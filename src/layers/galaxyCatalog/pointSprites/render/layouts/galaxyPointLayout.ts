import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** `@group(0)` of the colour pipeline: the per-frame uniforms. */
export const GALAXY_POINT_LAYOUT = bindGroupLayoutSpec('points-bgl-group0', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);
