import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import BRIGHT from '../../../../shaders/bloom/brightFragment.wesl?static';

/** Every bloom fragment binds the same sampler, texture and uniform, so one layout serves them all and any bind group binds on any pipeline. */
export const BLOOM_LAYOUT = bindGroupLayoutOf(BRIGHT, 0);
