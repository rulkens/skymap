import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHELL_VERTEX from '../../../../../services/gpu/shaders/atmosphere/shell/vertex.wesl?static';
import SHELL_FRAGMENT from '../../../../../services/gpu/shaders/atmosphere/shell/fragment.wesl?static';

export const SHELL_LAYOUT = bindGroupLayoutOf([SHELL_VERTEX, SHELL_FRAGMENT], 0);
