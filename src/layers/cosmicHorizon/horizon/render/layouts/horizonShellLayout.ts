import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const HORIZON_SHELL_LAYOUT = bindGroupLayoutSpec('horizonShell-bgl-uniforms', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);
