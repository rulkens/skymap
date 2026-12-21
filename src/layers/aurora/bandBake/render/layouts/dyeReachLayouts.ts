import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/dyeReach.wesl?static';

/** One layout per entry point of `dyeReach.wesl`: each binds only what that entry reaches. */
export const DYE_REACH_LAYOUTS = {
  seedReach: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'seedReach' }),
  floodReach: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'floodReach' }),
  writeStage: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'writeStage' }),
};
