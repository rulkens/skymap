import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/scalarVolume/vertex.wesl?static';

/** One buffer of cube corners. */
export const VOLUME_CORNER_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs_main', { stepMode: 'vertex', fields: ['cornerLocal'] }),
] as const;
