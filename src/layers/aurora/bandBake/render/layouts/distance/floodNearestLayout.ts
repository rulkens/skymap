import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/aurora/bandBake/distance.wesl?static';

export const FLOOD_NEAREST_LAYOUT = bindGroupLayoutOf(SHADER, 0, {}, { entry: 'floodNearest' });
