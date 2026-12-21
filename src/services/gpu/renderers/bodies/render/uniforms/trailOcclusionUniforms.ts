import FRAGMENT from '../../../../shaders/bodies/orbitTrail/fragment.wesl?static';

/** `OcclusionUniforms`' layout (`lib/trailOcclusion.wesl`), computed from a shader that binds it; every importer sees the same struct. */
export const TRAIL_OCCLUSION_UNIFORMS = FRAGMENT.structs.OcclusionUniforms.uniform;
