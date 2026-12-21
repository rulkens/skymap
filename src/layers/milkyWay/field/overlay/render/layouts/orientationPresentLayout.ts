import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import PRESENT from '../../../../../../services/gpu/shaders/milkyWay/ismMap/orientationPresent.wesl?static';

export const ORIENTATION_PRESENT_LAYOUT = bindGroupLayoutOf(PRESENT, 0);
