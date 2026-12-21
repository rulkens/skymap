import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import BUBBLE_PRESENT_VS from '../../../../../../services/gpu/shaders/milkyWay/field/bubblePresent/vertex.wesl?static';
import BUBBLE_PRESENT_FS from '../../../../../../services/gpu/shaders/milkyWay/field/bubblePresent/fragment.wesl?static';

export const BUBBLE_PRESENT_LAYOUT = bindGroupLayoutOf([BUBBLE_PRESENT_VS, BUBBLE_PRESENT_FS], 0);
