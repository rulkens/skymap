import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/aurora/bandBake/dyeReach.wesl?static';

export const WRITE_STAGE_LAYOUT = bindGroupLayoutOf(SHADER, 0, {}, { entry: 'writeStage' });
