import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import STAR_GRAIN_BAKE from '../../../../../../services/gpu/shaders/milkyWay/field/starGrainBake.wesl?static';

export const STAR_GRAIN_POINTS_LAYOUT = bindGroupLayoutOf(STAR_GRAIN_BAKE, 0);
