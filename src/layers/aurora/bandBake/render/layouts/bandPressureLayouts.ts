import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/pressure.wesl?static';

/** One layout per entry point of `pressure.wesl`: each binds only what that entry reaches. */
export const BAND_PRESSURE_LAYOUTS = {
  smoothPressure: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'smoothPressure' }),
  restrictResidual: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'restrictResidual' }),
  prolongCorrection: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'prolongCorrection' }),
};
