import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/aurora/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/aurora/fragment.wesl?static';

export const AURORA_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
