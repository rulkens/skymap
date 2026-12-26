import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import COMPUTE from '../../../../../services/gpu/shaders/flow/compute.wesl?static';

/** One layout, one bind group for seed, advect and streamline: `acc` is advect-only but declared for all three. */
export const FLOW_COMPUTE_LAYOUT = bindGroupLayoutOf(COMPUTE, 0);
