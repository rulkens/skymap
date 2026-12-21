// One u32, the code `fragment.wesl` dims. Written and copied inside one draw call, so every
// renderer instance can share it.
export const PICK_DEBUG_OVERLAY_DIM_CODE_SCRATCH = new Uint32Array(1);
