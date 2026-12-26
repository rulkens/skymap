import VERTEX from '../../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/vertex.wesl?static';

/** `Uniforms` of `proceduralDisks/io.wesl`, laid out from the WGSL the GPU compiles. */
export const PROCEDURAL_DISK_UNIFORM_LAYOUT = VERTEX.structs.CameraPosUniforms.uniform;
