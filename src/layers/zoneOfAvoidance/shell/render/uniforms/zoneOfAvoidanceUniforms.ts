import FRAGMENT from '../../../../../services/gpu/shaders/zoneOfAvoidance/fragment.wesl?static';

/** `Uniforms`' layout, computed from the shader the GPU compiles; the visual and pick fragments share it. */
export const ZONE_OF_AVOIDANCE_UNIFORMS = FRAGMENT.structs.Uniforms.uniform;
