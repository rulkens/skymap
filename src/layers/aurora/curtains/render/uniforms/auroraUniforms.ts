import FRAGMENT from '../../../../../services/gpu/shaders/aurora/fragment.wesl?static';

/** `AuroraUniforms`' layout, computed from the shader the GPU compiles. */
export const AURORA_UNIFORMS = FRAGMENT.structs.AuroraUniforms.uniform;
