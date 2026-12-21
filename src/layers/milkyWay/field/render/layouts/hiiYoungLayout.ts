import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/hiiSplat/youngFragment.wesl?static';

export const HII_YOUNG_LAYOUT = bindGroupLayoutOf([VS, FS], 0);
