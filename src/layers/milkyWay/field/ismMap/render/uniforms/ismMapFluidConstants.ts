import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidStep.wesl?static';

/** `IsmMapFluidConstants`' layout, computed from the shader the GPU compiles; both fluid passes bind this one struct. */
export const ISM_MAP_FLUID_CONSTANTS = SHADER.structs.IsmMapFluidConstants.uniform;
