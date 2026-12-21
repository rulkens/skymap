import type { BufferSlotSpec } from '../../../../../@types/rendering/resources/BufferSlotSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * One point-pick call's GPU bytes within a submit: its camera block and its instance records. A
 * call of its own, because a regrown shared buffer would drop the earlier calls' recorded bytes.
 */
export type BodyPickPointCallRecord = {
  uniforms: UniformBufferSpec;
  instances: BufferSlotSpec;
};
