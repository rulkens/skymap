import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/placeDust.wesl?static';

/** `PlaceDustParams`' layout, computed from the shader the GPU compiles. */
export const PLACE_DUST_UNIFORMS = SHADER.structs.PlaceDustParams.uniform;
