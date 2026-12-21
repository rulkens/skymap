import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/bodies/orbitTrail/vertex.wesl?static';

/** Per-instance attributes only: `vsRibbon` generates its geometry from `@builtin(vertex_index)`. */
export const ORBIT_TRAIL_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vsRibbon', { stepMode: 'instance' }),
] as const;
