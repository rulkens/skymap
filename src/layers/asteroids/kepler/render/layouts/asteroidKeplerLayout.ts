import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import COMPUTE from '../../../../../services/gpu/shaders/asteroids/kepler/compute.wesl?static';

export const ASTEROID_KEPLER_LAYOUT = bindGroupLayoutOf(COMPUTE, 0);
