import FRAGMENT from '../../../../../services/gpu/shaders/filaments/fragment.wesl?static';

/** `Uniforms`' layout, computed from the shader the GPU compiles. */
export const FILAMENT_UNIFORMS = FRAGMENT.structs.Uniforms.uniform;
