import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** @group(2): one source's packed records, vertex-pulled. */
export const STAR_RECORDS_LAYOUT = bindGroupLayoutSpec('star-catalog-records-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'read-only-storage'),
]);
