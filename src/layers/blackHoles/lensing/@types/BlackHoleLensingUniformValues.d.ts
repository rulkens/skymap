import type { UniformValues } from '../../../body/@types/UniformValues';
import type { BLACK_HOLE_LENSING_UNIFORMS } from '../render/uniforms/blackHoleLensingUniforms';

/** `BlackHoleLensingUniforms`' fields, named as the shader names them. */
export type BlackHoleLensingUniformValues = UniformValues<typeof BLACK_HOLE_LENSING_UNIFORMS>;
