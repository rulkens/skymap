import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/atmosphere/shell/vertex.wesl?static';

/** The unit sphere's positions, one buffer: slot 0. */
export const SHELL_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['position'] }),
] as const;
