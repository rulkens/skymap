import FRAGMENT from '../../../../../services/gpu/shaders/bodies/texturedBody/fragment.wesl?static';

/** `TexturedBodyUniforms`' layout, computed from the shader the GPU compiles. */
export const TEXTURED_BODY_UNIFORMS = FRAGMENT.structs.TexturedBodyUniforms.uniform;
