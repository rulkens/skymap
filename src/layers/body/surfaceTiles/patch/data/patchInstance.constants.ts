import VERTEX from '../../../../../services/gpu/shaders/bodies/surfaceTile/vertex.wesl?static';

/** `PatchInstance`'s layout, computed from the shader the GPU compiles; `size` is the per-patch stride. */
export const PATCH_INSTANCE = VERTEX.structs.PatchInstance.storage;
