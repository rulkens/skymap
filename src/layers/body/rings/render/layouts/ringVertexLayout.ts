import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/ring/vertex.wesl?static';

/** Positions only: the fragment derives the strip u from the local position and the inner ratio. */
export const RING_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['position'] }),
] as const;
