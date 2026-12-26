import FRAGMENT from '../../../../../services/gpu/shaders/lightTime/fragment.wesl?static';

/** `Uniforms`' layout (`lightTime/io.wesl`), computed from the shader the GPU compiles. */
export const LIGHT_TIME_UNIFORMS = FRAGMENT.structs.Uniforms.uniform;
