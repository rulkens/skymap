import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/additiveUpsample/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/additiveUpsample/fragment.wesl?static';

/** The star-aggregate upsample fragment declares the same two variables, so one bind group serves both pipelines. */
export const UPSAMPLE_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
