import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import PICK_VS from '../../../../../services/gpu/shaders/milkyWay/pick/vertex.wesl?static';
import PICK_FS from '../../../../../services/gpu/shaders/milkyWay/pick/pick.wesl?static';

export const MILKY_WAY_PICK_SOURCE_LAYOUT = bindGroupLayoutOf([PICK_VS, PICK_FS], 2);
