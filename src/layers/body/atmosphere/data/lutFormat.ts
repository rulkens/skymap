/** HDR in-scatter values exceed 1.0, so the LUTs cannot be an 8-bit format. */
export const LUT_FORMAT: GPUTextureFormat = 'rgba16float';

/** The froxel volumes hold HDR in-scatter too. */
export const FROXEL_FORMAT: GPUTextureFormat = 'rgba16float';
