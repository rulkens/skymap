import type { ResizableBufferSpec } from '../../../../../@types/rendering/resources/ResizableBufferSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * One point-pick draw's GPU bytes: its camera block and its instance records. A
 * call of its own, because a regrown shared buffer would drop the earlier calls' recorded bytes.
 */
export type BodyPickPointCallRecord = {
  uniforms: UniformBufferSpec;
  instances: ResizableBufferSpec;
};
