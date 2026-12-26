import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/structureMarker/halo.wesl?static';

/** One instance record per marker, read by both the halo and the ring pipeline. */
export const MARKER_VERTEX_BUFFERS = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance' }),
] as const;
