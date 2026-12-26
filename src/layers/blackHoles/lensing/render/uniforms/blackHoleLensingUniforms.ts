import FRAGMENT from '../../../../../services/gpu/shaders/bodies/blackHoleLensing/fragment.wesl?static';

/** `BlackHoleLensingUniforms`' layout, computed from the shader the GPU compiles. */
export const BLACK_HOLE_LENSING_UNIFORMS = FRAGMENT.structs.BlackHoleLensingUniforms.uniform;
