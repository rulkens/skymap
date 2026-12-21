import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import DUST_NOISE_BAKE from '../../../../../../services/gpu/shaders/milkyWay/field/dustNoiseBake.wesl?static';

/** Both noise bake shaders write one rgba8unorm 3D volume at binding 0, so one layout serves them. */
export const BAKE_VOLUME_LAYOUT = bindGroupLayoutOf(DUST_NOISE_BAKE, 0);
