import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/milkyWay/sprites/stars.wesl?static';

/** Slot-1 star record, mirroring generate.wesl's writer. */
export const MILKY_WAY_CLOUD_STAR_INSTANCE_LAYOUT = vertexLayoutOf(VERTEX, 'vs', {
  stepMode: 'instance',
  fields: ['inPos', 'inColor', 'inSB'],
});
