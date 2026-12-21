import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import DUST from '../../../../../services/gpu/shaders/milkyWay/sprites/dust.wesl?static';
import STARS from '../../../../../services/gpu/shaders/milkyWay/sprites/stars.wesl?static';

export const MILKY_WAY_CLOUD_LAYOUT = bindGroupLayoutOf([DUST, STARS], 0);
