import type { UniformValues } from '../../../../@types/rendering/UniformValues';
import type { RING_UNIFORMS } from '../render/uniforms/ringUniforms';

/** `RingUniforms`' fields, named as the shader names them. */
export type RingUniformValues = UniformValues<typeof RING_UNIFORMS>;
