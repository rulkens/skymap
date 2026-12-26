import SHADER from '../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustCdfScan.wesl?static';

/** `IsmMapCdfArmEnvelopeEntry`' layout, computed from the shader the GPU compiles: one element of `armEnvelopeBuf`. */
export const ISM_MAP_CDF_ARM_ENVELOPE_ENTRY = SHADER.structs.IsmMapCdfArmEnvelopeEntry.storage;
