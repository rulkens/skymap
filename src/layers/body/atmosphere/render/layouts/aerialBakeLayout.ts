import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import BAKE from '../../../../../services/gpu/shaders/atmosphere/aerialPerspective/bake.wesl?static';

export const AERIAL_BAKE_LAYOUT = bindGroupLayoutOf(BAKE, 0);
