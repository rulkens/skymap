import TRANSMITTANCE from '../../../../../services/gpu/shaders/atmosphere/transmittanceLut.wesl?static';

/** `ScatteringParams`' layout, computed from the bake shader the aurora runs for Earth's table. */
export const EARTH_SCATTERING_UNIFORMS = TRANSMITTANCE.structs.ScatteringParams.uniform;
