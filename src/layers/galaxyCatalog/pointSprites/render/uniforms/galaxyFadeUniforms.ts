import FRAGMENT from '../../../../../services/gpu/shaders/galaxyCatalog/points/colorFragment.wesl?static';

/** The colour fragment's `FadeUniforms` (`@group(1)`): one opacity f32 and its padding, 16 bytes. */
export const GALAXY_FADE_UNIFORMS = FRAGMENT.structs.FadeUniforms.uniform;
