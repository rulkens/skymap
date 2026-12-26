import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/filaments/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/filaments/fragment.wesl?static';

export const FILAMENT_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
