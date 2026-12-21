/**
 * Dust's MULTIPLY blend: the fragment's transmittance T composes as `T * dst`, exactly how
 * extinction works (no light behind dust => 0). Swapped factors give a plausible but
 * physically-wrong image with no error.
 */
export const MILKY_WAY_DUST_BLEND: GPUBlendState = {
  color: { srcFactor: 'dst', dstFactor: 'zero', operation: 'add' },
  alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' },
};
