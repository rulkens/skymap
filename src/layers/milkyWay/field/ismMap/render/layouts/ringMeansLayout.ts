import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** Each ring-reduce kernel owns a disjoint binding range of the one module, so each gets its own group-0 layout. */
export const RING_MEANS_LAYOUT = bindGroupLayoutSpec('ism-map-ring-means-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.COMPUTE,
    texture: { sampleType: 'unfilterable-float' },
  },
  bufferEntry(1, GPUShaderStage.COMPUTE, 'storage'),
]);
