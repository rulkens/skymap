import SHADER from '../../../gpu/shaders/milkyWay/sprites/generateStars.wesl?static';

/** `GenUniforms`' layout, computed from the shader the GPU compiles: the one authority for the generation UBO's offsets and array sizes. */
export const GENERATION_UNIFORMS = SHADER.structs.GenUniforms.uniform;
