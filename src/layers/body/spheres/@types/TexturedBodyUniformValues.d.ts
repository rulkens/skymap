import type { UniformValues } from '../../../../@types/rendering/UniformValues';
import type { TEXTURED_BODY_UNIFORMS } from '../render/uniforms/texturedBodyUniforms';

/** `TexturedBodyUniforms`' fields, named as the shader names them. */
export type TexturedBodyUniformValues = UniformValues<typeof TEXTURED_BODY_UNIFORMS>;
