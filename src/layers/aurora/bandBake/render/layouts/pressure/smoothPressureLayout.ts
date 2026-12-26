import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/aurora/bandBake/pressure.wesl?static';

export const SMOOTH_PRESSURE_LAYOUT = bindGroupLayoutOf(SHADER, 0, {}, { entry: 'smoothPressure' });
