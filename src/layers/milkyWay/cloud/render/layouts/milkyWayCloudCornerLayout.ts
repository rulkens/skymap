import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/milkyWay/sprites/dust.wesl?static';

/** Slot-0 corner quad, shared by the dust and star pipelines. */
export const MILKY_WAY_CLOUD_CORNER_LAYOUT = vertexLayoutOf(VERTEX, 'vs', {
  stepMode: 'vertex',
  fields: ['corner'],
});
