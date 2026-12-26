import type { UniformValues } from '../../../body/@types/UniformValues';
import type { DUST_EXTINCTION_UNIFORMS } from '../render/uniforms/dustExtinctionUniforms';

/** `DustExtinctionUniforms`' fields, named as the shader names them. */
export type DustExtinctionUniformValues = UniformValues<typeof DUST_EXTINCTION_UNIFORMS>;
