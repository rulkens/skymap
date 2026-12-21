import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SKY_VIEW from '../../../../../services/gpu/shaders/atmosphere/skyViewLut.wesl?static';

export const SKY_VIEW_LAYOUT = bindGroupLayoutOf(SKY_VIEW, 0);
