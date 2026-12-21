import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/galaxyCatalog/points/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/galaxyCatalog/points/colorFragment.wesl?static';

export const GALAXY_POINT_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
