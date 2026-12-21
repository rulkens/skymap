import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../shaders/labels/vertex.wesl?static';

/** Slot 0 the shared unit-quad corners; slot 1 one glyph. */
export const LABEL_GLYPH_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['corner'] }),
  vertexLayoutOf(VERTEX, 'vs', {
    stepMode: 'instance',
    fields: ['localOffset', 'localSize', 'uvRect', 'labelIndex', 'fontIndex'],
  }),
] as const;
