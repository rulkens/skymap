import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/asteroids/points/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/asteroids/points/fragment.wesl?static';

export const ASTEROID_POINTS_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
