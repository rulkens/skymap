import FRAGMENT from '../../../../../services/gpu/shaders/bodies/earth/fragment.wesl?static';

/** `EarthSurfaceUniforms`' layout, computed from the shader the GPU compiles. */
export const EARTH_SURFACE_UNIFORMS = FRAGMENT.structs.EarthSurfaceUniforms.uniform;
