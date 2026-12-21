import VERTEX from '../../../../shaders/bodies/meshBody/vertex.wesl?static';

/** `MeshBodyUniforms`' layout, computed from the shader the GPU compiles. */
export const MESH_BODY_UNIFORMS = VERTEX.structs.MeshBodyUniforms.uniform;
