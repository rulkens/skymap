import SHADER from '../../../../../services/gpu/shaders/milkyWay/ismMap/placeArmCloud.wesl?static';

/** `ArmCloudArmRecord`'s layout, computed from the shader the GPU compiles: one element of `armRecords`. */
export const ARM_CLOUD_ARM_RECORD = SHADER.structs.ArmCloudArmRecord.storage;
