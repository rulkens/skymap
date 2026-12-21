import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const PICK_DEBUG_OVERLAY_LAYOUT = bindGroupLayoutSpec('pickDebugOverlay-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT,
    // 'uint' matches the r32uint pick texture; float or sint fail validation at bind.
    texture: { sampleType: 'uint' },
  },
  bufferEntry(1, GPUShaderStage.FRAGMENT, 'uniform'),
]);
