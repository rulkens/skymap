import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/placeDigVeil.wesl?static';

export const PLACE_DIG_VEIL_LAYOUT = bindGroupLayoutOf(SHADER, 0);
