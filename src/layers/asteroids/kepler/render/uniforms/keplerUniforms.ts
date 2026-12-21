import COMPUTE from '../../../../../services/gpu/shaders/asteroids/kepler/compute.wesl?static';

/** `KeplerUniforms` (`asteroids/kepler/compute.wesl`), laid out from the WGSL the GPU compiles. */
export const KEPLER_UNIFORM_LAYOUT = COMPUTE.structs.KeplerUniforms.uniform;
