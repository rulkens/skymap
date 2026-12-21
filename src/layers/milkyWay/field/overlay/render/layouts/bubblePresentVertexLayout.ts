import { vertexLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../../services/gpu/shaders/milkyWay/field/bubblePresent/vertex.wesl?static';

/** One instance per bubble: centre and radius, kind. */
export const BUBBLE_PRESENT_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'instance' }),
] as const;
