import type { UniformValues } from '../../../../@types/rendering/UniformValues';
import type { AURORA_UNIFORMS } from '../render/uniforms/auroraUniforms';

/** `AuroraUniforms`' fields (`shaders/aurora/io.wesl` says what each is). */
export type AuroraUniformValues = UniformValues<typeof AURORA_UNIFORMS>;
