import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/flow.wesl?static';

/** One layout per entry point of `flow.wesl`: each binds only what that entry reaches. */
export const BAND_FLOW_LAYOUTS = {
  seedFlow: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'seedFlow' }),
  advectFlow: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'advectFlow' }),
  divergenceOf: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'divergenceOf' }),
  projectFlow: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'projectFlow' }),
  spreadFlow: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'spreadFlow' }),
};
