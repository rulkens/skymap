import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import APPLY from '../../../../../services/gpu/shaders/atmosphere/aerialPerspective/fragment.wesl?static';

export const AERIAL_APPLY_LAYOUT = bindGroupLayoutOf(APPLY, 0);
