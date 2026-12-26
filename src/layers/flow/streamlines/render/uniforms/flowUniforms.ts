import COMPUTE from '../../../../../services/gpu/shaders/flow/compute.wesl?static';
import VERTEX from '../../../../../services/gpu/shaders/flow/vertex.wesl?static';

/** `IntegratorParams` of `flow/compute.wesl`, laid out from the WGSL the GPU compiles. */
export const FLOW_INTEGRATOR_LAYOUT = COMPUTE.structs.IntegratorParams.uniform;
/** `Cam` of `flow/io.wesl`, as the ribbon vertex stage declares it. */
export const FLOW_CAM_LAYOUT = VERTEX.structs.Cam.uniform;
