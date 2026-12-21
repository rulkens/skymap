import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/texturedBody/vertex.wesl?static';

/** One buffer per attribute, in the slot order `uvSphereMesh` uploads them. */
export const TEXTURED_BODY_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['position'] }),
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['uv'] }),
] as const;
