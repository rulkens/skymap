import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/aurora/bandBake/fineFluid.wesl?static';

export const RETURN_VELOCITY_LAYOUT = bindGroupLayoutOf(SHADER, 0, {}, { entry: 'returnVelocity' });
