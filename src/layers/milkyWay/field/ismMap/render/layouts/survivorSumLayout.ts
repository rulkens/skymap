import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ringReduce.wesl?static';

export const SURVIVOR_SUM_LAYOUT = bindGroupLayoutOf(SHADER, 0, {}, { entry: 'csSurvivorSum' });
