import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/aurora/bandBake/flow.wesl?static';

export const PROJECT_FLOW_LAYOUT = bindGroupLayoutOf(SHADER, 0, {}, { entry: 'projectFlow' });
