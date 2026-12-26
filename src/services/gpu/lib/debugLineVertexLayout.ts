import { vertexLayoutOf } from '../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../shaders/debugLines/vertex.wesl?static';

/** Slot 0 the shared unit-quad corners; slot 1 one line: `to` is a vec3, so the colour follows it unpadded. */
export const DEBUG_LINE_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['uv'] }),
  vertexLayoutOf(VERTEX, 'vs', {
    stepMode: 'instance',
    fields: ['fromAndWidth', 'to', 'color'],
  }),
] as const;
