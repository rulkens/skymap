import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/bodies/meshBody/vertex.wesl?static';

/** One buffer per attribute array, in `@location` order. */
export const MESH_BODY_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['position'] }),
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['normal'] }),
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['tangent'] }),
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['uv'] }),
] as const;
