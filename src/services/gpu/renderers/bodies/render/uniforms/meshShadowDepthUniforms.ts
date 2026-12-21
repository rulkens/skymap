import VERTEX from '../../../../shaders/bodies/meshShadow/vertex.wesl?static';

/** `MeshShadowDepthUniforms`' layout (one mat4 per shadow slot), computed from the shader. */
export const MESH_SHADOW_DEPTH_UNIFORMS = VERTEX.structs.MeshShadowDepthUniforms.uniform;
