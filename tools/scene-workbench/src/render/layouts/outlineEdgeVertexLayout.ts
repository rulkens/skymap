import { vertexLayoutOf } from '../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import vsCode from '../shaders/outlineOverlay/vertex.wesl?static';

/** One vertex per edge end: the corner position, in metres. */
export const OUTLINE_EDGE_VERTEX_LAYOUT = [
  vertexLayoutOf(vsCode, 'vsEdge', { stepMode: 'vertex' }),
] as const;
