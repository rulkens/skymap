import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/labels3d/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/labels3d/fragment.wesl?static';

export const LABEL3D_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
