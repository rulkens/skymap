import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustCdfScan.wesl?static';

/** `IsmMapCdfParams`' layout, computed from the shader the GPU compiles; all three scan kernels bind this one struct. */
export const ISM_MAP_CDF_UNIFORMS = SHADER.structs.IsmMapCdfParams.uniform;
