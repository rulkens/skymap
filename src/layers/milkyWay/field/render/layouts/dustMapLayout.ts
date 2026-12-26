import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/dustMap/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/dustMap/fragment.wesl?static';

export const DUST_MAP_LAYOUT = bindGroupLayoutOf([VS, FS], 0);
