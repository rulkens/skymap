import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import PICK from '../../../../../services/gpu/shaders/satellites/points/pick.wesl?static';
import VERTEX from '../../../../../services/gpu/shaders/satellites/points/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/satellites/points/fragment.wesl?static';

export const SATELLITE_POINTS_LAYOUT = bindGroupLayoutOf([PICK, VERTEX, FRAGMENT], 0);
