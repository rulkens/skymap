import VERTEX from '../../../../../services/gpu/shaders/asteroids/points/vertex.wesl?static';

/** `AsteroidUniforms` (`asteroids/points/io.wesl`), laid out from the WGSL the GPU compiles. */
export const ASTEROID_UNIFORM_LAYOUT = VERTEX.structs.AsteroidUniforms.uniform;
