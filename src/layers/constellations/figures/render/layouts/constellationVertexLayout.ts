import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/constellations/vertex.wesl?static';

/** Slot 0 the shared unit-quad corners; slot 1 per instance one segment: both ends and their apparent magnitudes. */
export const CONSTELLATION_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['uv'] }),
  vertexLayoutOf(VERTEX, 'vs', {
    stepMode: 'instance',
    fields: ['aWorld', 'aAppMag', 'bWorld', 'bAppMag'],
  }),
] as const;
