import FRAGMENT from '../../../../shaders/scalarVolume/fragment.wesl?static';

/** `RegionUniforms`' layout, computed from the shader the GPU compiles. */
export const VOLUME_REGION_UNIFORMS = FRAGMENT.structs.RegionUniforms.uniform;
