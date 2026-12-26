/** The SINGLE home for the transmittance LUT's size: its bake shader derives its bounds and uv divisor from `textureDimensions(outTex)`. */
export const TRANSMITTANCE_LUT_SIZE: readonly [number, number] = [256, 64];

/** The transmittance and sky-view bakes dispatch 8×8 workgroups (`@workgroup_size(8,8)`). */
export const LUT_WORKGROUP_SIZE = 8;
