import FRAGMENT from '../../../../../services/gpu/shaders/constellations/fragment.wesl?static';

/** The fragment's `FadeUniforms` layout (`@group(1)`). */
export const CONSTELLATION_FADE_UNIFORMS = FRAGMENT.structs.FadeUniforms.uniform;
