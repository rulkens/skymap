import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/horizonShell/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/horizonShell/fragment.wesl?static';

export const HORIZON_SHELL_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
