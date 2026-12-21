import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapCartesianBake.wesl?static';

export const CARTESIAN_BAKE_LAYOUT = bindGroupLayoutOf(SHADER, 0);
