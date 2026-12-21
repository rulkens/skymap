import FRAGMENT from '../../../../../services/gpu/shaders/dustExtinction/fragment.wesl?static';

/** `DustExtinctionUniforms`' layout, computed from the shader the GPU compiles. */
export const DUST_EXTINCTION_UNIFORMS = FRAGMENT.structs.DustExtinctionUniforms.uniform;
