/** The SINGLE home for each LUT's size: the bake shaders derive their bounds and uv divisor from `textureDimensions(outTex)`. */
export const TRANSMITTANCE_LUT_SIZE: readonly [number, number] = [256, 64];
/** One workgroup per texel (`multiScatterLut.wesl`), so this is also its dispatch size. */
export const MULTI_SCATTER_LUT_SIZE: readonly [number, number] = [32, 32];
/** Before the first tier resize; `SKY_VIEW_LUT_SIZE_BY_TIER` sets the live one. */
export const SKY_VIEW_LUT_SIZE: readonly [number, number] = [192, 108];

/** The transmittance and sky-view bakes dispatch 8×8 workgroups (`@workgroup_size(8,8)`). */
export const LUT_WORKGROUP_SIZE = 8;

/** Matches `bake.wesl`'s `@workgroup_size(8, 8, 1)` over (x, y); z is its loop. */
export const FROXEL_BAKE_WORKGROUP_SIZE = 8;
