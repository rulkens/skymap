import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import MULTI_SCATTER from '../../../../../services/gpu/shaders/atmosphere/multiScatterLut.wesl?static';

export const MULTI_SCATTER_LAYOUT = bindGroupLayoutOf(MULTI_SCATTER, 0);
