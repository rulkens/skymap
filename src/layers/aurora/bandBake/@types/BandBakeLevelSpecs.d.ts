import type { StorageBufferSpec } from '../../../../@types/rendering/resources/StorageBufferSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** One level of a pressure pyramid; a pass reads one of its cell buffers and writes the other. */
export type BandBakeLevelSpecs = {
  uniform: UniformBufferSpec;
  cellsA: StorageBufferSpec;
  cellsB: StorageBufferSpec;
};
