import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/extrasFragment.wesl?static';

export const HII_EXTRAS_LAYOUT = bindGroupLayoutOf([VS, FS], 0);
