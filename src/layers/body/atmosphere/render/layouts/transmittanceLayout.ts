import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { LUT_FORMAT } from '../../data/lutFormat.constants';

// Layouts mirror each module's `@group(0)` exactly; a mismatch is a silent mis-index.
// group 0: [0] ScatteringParams, [1] storage tex.
export const TRANSMITTANCE_LAYOUT = bindGroupLayoutSpec('atmosphere-transmittance-bgl', [
  bufferEntry(0, GPUShaderStage.COMPUTE, 'uniform'),
  {
    binding: 1,
    visibility: GPUShaderStage.COMPUTE,
    storageTexture: { access: 'write-only', format: LUT_FORMAT },
  },
]);
