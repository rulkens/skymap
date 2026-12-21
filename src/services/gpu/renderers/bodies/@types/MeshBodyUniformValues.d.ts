import type { StructLayout } from '../../../../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import type { MESH_BODY_UNIFORMS } from '../render/uniforms/meshBodyUniforms';

/** `MeshBodyUniforms`' fields, named as the shader names them. */
export type MeshBodyUniformValues =
  typeof MESH_BODY_UNIFORMS extends StructLayout<infer V> ? V : never;
