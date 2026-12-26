import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/vertex.wesl?static';

/** The procedural-disk instance record, shared by the visual draw and the pick (they differ only in the fragment). */
export const PROCEDURAL_DISK_VERTEX_LAYOUT = vertexLayoutOf(VERTEX, 'vs', {
  stepMode: 'instance',
});
