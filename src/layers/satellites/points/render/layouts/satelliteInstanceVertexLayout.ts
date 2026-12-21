import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/satellites/points/vertex.wesl?static';

/** The per-satellite instance stream both pipelines read. */
export const SATELLITE_INSTANCE_VERTEX_LAYOUT = vertexLayoutOf(VERTEX, 'vs', {
  stepMode: 'instance',
});
