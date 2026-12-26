import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/cloudShell/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/cloudShell/fragment.wesl?static';

export const CLOUD_SHELL_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
