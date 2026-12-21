import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/placeArmSpurCloud.wesl?static';

export const PLACE_ARM_SPUR_CLOUD_LAYOUT = bindGroupLayoutOf(SHADER, 0);
