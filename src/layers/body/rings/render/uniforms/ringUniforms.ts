import FRAGMENT from '../../../../../services/gpu/shaders/bodies/ring/fragment.wesl?static';

/** `RingUniforms`' layout, computed from the shader the GPU compiles. */
export const RING_UNIFORMS = FRAGMENT.structs.RingUniforms.uniform;
