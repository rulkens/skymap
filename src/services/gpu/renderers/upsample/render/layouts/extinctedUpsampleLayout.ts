import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import FRAGMENT from '../../../../shaders/additiveUpsample/extinctedFragment.wesl?static';

/** `@group(1)` of the extincted upsample: the τ row and kRgb, read by its fragment. */
export const EXTINCTED_UPSAMPLE_LAYOUT = bindGroupLayoutOf(FRAGMENT, 1);
