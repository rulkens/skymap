import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/earth/vertex.wesl?static';

/** One buffer per attribute, in the slot order `drawEarth` binds and `uploadEarthMesh` fills them. */
export const EARTH_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['position'] }),
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['uv'] }),
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['tangent'] }),
] as const;
