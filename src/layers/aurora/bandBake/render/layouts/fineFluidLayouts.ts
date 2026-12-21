import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/fineFluid.wesl?static';

/** One layout per entry point of `fineFluid.wesl`: each binds only what that entry reaches. */
export const FINE_FLUID_LAYOUTS = {
  seedDye: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'seedDye' }),
  seedShear: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'seedShear' }),
  carrierOf: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'carrierOf' }),
  carryVelocity: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'carryVelocity' }),
  returnVelocity: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'returnVelocity' }),
  correctVelocity: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'correctVelocity' }),
  carryDye: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'carryDye' }),
  returnDye: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'returnDye' }),
  correctDye: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'correctDye' }),
  advectPoints: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'advectPoints' }),
  keepStage: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'keepStage' }),
};
