import SHADER from '../../../../../services/gpu/shaders/milkyWay/ismMap/placeArmSpurCloud.wesl?static';

/** `SpurRecord`'s layout, computed from the shader the GPU compiles: one element of `spurRecords`. */
export const ARM_SPUR_CLOUD_RECORD = SHADER.structs.SpurRecord.storage;
