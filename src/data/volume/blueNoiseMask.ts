/**
 * Dimensions and URL of the committed blue-noise mask (`public/lut/blueNoise.bin`), read by its
 * builder and by the density and eye Layers, which size their texture. The shaders read the
 * texture's own dimensions, so WGSL holds no copy. A relative URL: the mask rides the static shell,
 * not the R2 manifest.
 */
export const BLUE_NOISE_MASK_URL = '/lut/blueNoise.bin';
export const BLUE_NOISE_MASK_SIZE = 64;
export const BLUE_NOISE_MASK_SLICES = 16;
