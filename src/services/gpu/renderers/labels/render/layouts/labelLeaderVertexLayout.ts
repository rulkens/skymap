import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/labels/vertex.wesl?static';

/** The leader line is the unit quad alone. */
export const LABEL_LEADER_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vsLeader', { stepMode: 'vertex', fields: ['corner'] }),
] as const;
