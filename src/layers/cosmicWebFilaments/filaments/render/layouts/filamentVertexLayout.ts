import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/filaments/vertex.wesl?static';

/** Slot 0 the shared unit-quad corners; slot 1 per instance one segment: both ends and their densities. */
export const FILAMENT_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['uv'] }),
  vertexLayoutOf(VERTEX, 'vs', {
    stepMode: 'instance',
    fields: ['startPos', 'startDensity', 'endPos', 'endDensity'],
  }),
] as const;
