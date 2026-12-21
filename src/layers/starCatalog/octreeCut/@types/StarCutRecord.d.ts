import type { StorageBufferSpec } from '../../../../@types/rendering/resources/StorageBufferSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * One cut's GPU buffers (the live frame's, or a sky capture's): fade opacity, leaf and aggregate
 * lists, draw records and uniforms, sized once to the octree's worst case.
 */
export type StarCutRecord = {
  readonly opacity: StorageBufferSpec;
  readonly leafList: StorageBufferSpec;
  readonly aggList: StorageBufferSpec;
  readonly draws: StorageBufferSpec;
  readonly hist: StorageBufferSpec;
  readonly uniforms: UniformBufferSpec;
};
