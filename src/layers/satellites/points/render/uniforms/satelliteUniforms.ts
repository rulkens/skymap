import VERTEX from '../../../../../services/gpu/shaders/satellites/points/vertex.wesl?static';

/** `SatelliteUniforms` (`satellites/points/io.wesl`), laid out from the WGSL the GPU compiles. */
export const SATELLITE_UNIFORM_LAYOUT = VERTEX.structs.SatelliteUniforms.uniform;
