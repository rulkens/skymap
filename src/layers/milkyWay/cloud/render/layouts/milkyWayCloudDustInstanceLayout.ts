import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/milkyWay/sprites/dust.wesl?static';

/** Slot-1 dust record, mirroring generate.wesl's writer. */
export const MILKY_WAY_CLOUD_DUST_INSTANCE_LAYOUT = vertexLayoutOf(VERTEX, 'vs', {
  stepMode: 'instance',
  fields: ['inPos', 'inSize', 'inColor', 'inOp'],
});
