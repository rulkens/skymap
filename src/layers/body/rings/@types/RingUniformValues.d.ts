import type { UniformValues } from '../../@types/UniformValues';
import type { RING_UNIFORMS } from '../data/ringUniforms.constants';

/** `RingUniforms`' fields, named as the shader names them. */
export type RingUniformValues = UniformValues<typeof RING_UNIFORMS>;
