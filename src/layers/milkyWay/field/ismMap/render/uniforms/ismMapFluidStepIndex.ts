import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidStep.wesl?static';

/** `IsmMapFluidStepIndex`' layout: one row per fluid step, each at a device-aligned offset. */
export const ISM_MAP_FLUID_STEP_INDEX = SHADER.structs.IsmMapFluidStepIndex.uniform;
