import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import TRANSMITTANCE from '../../../../../services/gpu/shaders/atmosphere/transmittanceLut.wesl?static';

/** The body Layer's own bake shader, bound for the aurora's copy of Earth's table. */
export const EARTH_TRANSMITTANCE_LAYOUT = bindGroupLayoutOf(TRANSMITTANCE, 0);
