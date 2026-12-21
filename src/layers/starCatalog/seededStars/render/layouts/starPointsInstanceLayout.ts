import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/starPoints/vertex.wesl?static';

/** The seeded-star point record: position, colour, absolute magnitude. */
export const STAR_POINTS_INSTANCE_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance' }),
] as const;
