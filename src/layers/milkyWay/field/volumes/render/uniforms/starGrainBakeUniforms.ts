import SHADER from '../../../../../../services/gpu/shaders/milkyWay/field/starGrainBake.wesl?static';

/** `StarGrainBakeParams`' layout, computed from the shader the GPU compiles. */
export const STAR_GRAIN_BAKE_UNIFORMS = SHADER.structs.StarGrainBakeParams.uniform;
