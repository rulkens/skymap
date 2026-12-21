import FRAGMENT from '../../../../shaders/scalarVolume/fragment.wesl?static';

/** `VolumeUniforms`' layout, computed from the shader the GPU compiles. */
export const VOLUME_UNIFORMS = FRAGMENT.structs.VolumeUniforms.uniform;
