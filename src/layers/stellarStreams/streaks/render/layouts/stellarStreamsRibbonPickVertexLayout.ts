import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/stellarStreams/ribbonPick/vertex.wesl?static';

/** One instance buffer per ribbon segment. */
export const STELLAR_STREAMS_RIBBON_PICK_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance' }),
] as const;
