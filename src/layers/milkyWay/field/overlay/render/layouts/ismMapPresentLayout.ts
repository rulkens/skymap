import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import PRESENT from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapPresent.wesl?static';

export const ISM_MAP_PRESENT_LAYOUT = bindGroupLayoutOf(PRESENT, 0);
