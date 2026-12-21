import FRAGMENT from '../../../../../services/gpu/shaders/horizonShell/fragment.wesl?static';

/** `Uniforms`' layout, computed from the shader the GPU compiles. */
export const HORIZON_SHELL_UNIFORMS = FRAGMENT.structs.Uniforms.uniform;
