import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/bodies/orbitTrail/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/bodies/orbitTrail/fragment.wesl?static';

export const ORBIT_TRAIL_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
