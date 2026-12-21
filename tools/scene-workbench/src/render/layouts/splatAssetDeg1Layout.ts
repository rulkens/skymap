import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const SPLAT_ASSET_DEG1_LAYOUT = bindGroupLayoutSpec('scene-splat-asset-deg1', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
]);
