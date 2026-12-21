import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../../services/gpu/shaders/galaxyCatalog/texturedDisks/vertex.wesl?static';

/** The 64-byte textured-disk instance record: posSize, uvRect, orient, hiRes (the hi-res LOD tuple). */
export const TEXTURED_DISK_VERTEX_LAYOUT = vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance' });
