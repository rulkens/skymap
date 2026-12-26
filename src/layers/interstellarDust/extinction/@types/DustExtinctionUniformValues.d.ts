import type { UniformValues } from '../../../../@types/rendering/UniformValues';
import type { DUST_EXTINCTION_UNIFORMS } from '../render/uniforms/dustExtinctionUniforms';

/** `DustExtinctionUniforms`' fields, named as the shader names them. */
export type DustExtinctionUniformValues = UniformValues<typeof DUST_EXTINCTION_UNIFORMS>;
