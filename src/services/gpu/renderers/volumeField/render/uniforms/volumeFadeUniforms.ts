import FRAGMENT from '../../../../shaders/scalarVolume/fragment.wesl?static';

/** `FadeUniforms`' layout, computed from the shader the GPU compiles. */
export const VOLUME_FADE_UNIFORMS = FRAGMENT.structs.FadeUniforms.uniform;
