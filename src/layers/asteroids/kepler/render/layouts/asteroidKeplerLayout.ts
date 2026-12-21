import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const CS = GPUShaderStage.COMPUTE;

/** Mirrors `compute.wesl`'s `@group(0)`: uniform, three read-only element buffers, three outputs. */
export const ASTEROID_KEPLER_LAYOUT = bindGroupLayoutSpec('asteroid-kepler-bgl', [
  bufferEntry(0, CS, 'uniform'),
  bufferEntry(1, CS, 'read-only-storage'),
  bufferEntry(2, CS, 'read-only-storage'),
  bufferEntry(3, CS, 'read-only-storage'),
  bufferEntry(4, CS, 'storage'),
  bufferEntry(5, CS, 'storage'),
  bufferEntry(6, CS, 'storage'),
]);
