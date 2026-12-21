import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import TRANSMITTANCE from '../../../../../services/gpu/shaders/atmosphere/transmittanceLut.wesl?static';

export const TRANSMITTANCE_LAYOUT = bindGroupLayoutOf(TRANSMITTANCE, 0);
