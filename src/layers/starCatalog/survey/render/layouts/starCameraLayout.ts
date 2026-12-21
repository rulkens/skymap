import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/starCatalog/pickFragment.wesl?static';

export const STAR_CAMERA_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
