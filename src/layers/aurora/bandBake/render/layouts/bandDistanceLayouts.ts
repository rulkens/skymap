import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/distance.wesl?static';

/** One layout per entry point of `distance.wesl`: each binds only what that entry reaches. */
export const BAND_DISTANCE_LAYOUTS = {
  seedNearest: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'seedNearest' }),
  floodNearest: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'floodNearest' }),
  measureLines: bindGroupLayoutOf(SHADER, 0, {}, { entry: 'measureLines' }),
};
