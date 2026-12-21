import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../../services/gpu/shaders/galaxyCatalog/texturedDisks/vertex.wesl?static';

/** The 64-byte disk instance record. The procedural-disk shader reads its first three vec4s from the same buffer, so the textured shader (all four) names it. */
export const QUAD_INSTANCE_BUFFER = vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance' });
