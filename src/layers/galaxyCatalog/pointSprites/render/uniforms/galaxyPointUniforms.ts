import VERTEX from '../../../../../services/gpu/shaders/galaxyCatalog/points/vertex.wesl?static';

/** `Uniforms` of `points/io.wesl`, laid out from the WGSL the GPU compiles. */
export const GALAXY_POINT_UNIFORM_LAYOUT = VERTEX.structs.Uniforms.uniform;
