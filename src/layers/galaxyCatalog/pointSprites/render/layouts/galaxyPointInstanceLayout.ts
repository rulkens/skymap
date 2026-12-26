import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/galaxyCatalog/points/vertex.wesl?static';

/** The per-instance stream both the colour and the pick pipeline declare. */
export const GALAXY_POINT_VERTEX_LAYOUT = vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance' });
