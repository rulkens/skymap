import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/debugLines/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/debugLines/fragment.wesl?static';

export const DEBUG_LINE_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
