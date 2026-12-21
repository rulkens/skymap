import FRAGMENT from '../../../../../services/gpu/shaders/constellations/fragment.wesl?static';

/** `Uniforms`' layout, computed from the shader the GPU compiles. */
export const CONSTELLATION_UNIFORMS = FRAGMENT.structs.Uniforms.uniform;
