import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/** One sphere pick draw's GPU bytes: its own uniform block, because a shared one would hand every draw of a submit the last write. */
export type BodyPickSphereCallRecord = { uniforms: UniformBufferSpec };
