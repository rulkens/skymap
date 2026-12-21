import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** Omits `sh1`: WebGPU validates a layout only against what the entry point statically uses, and `vs_deg0` never touches it. */
export const SPLAT_ASSET_DEG0_LAYOUT = bindGroupLayoutSpec('scene-splat-asset-deg0', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'read-only-storage'),
]);
