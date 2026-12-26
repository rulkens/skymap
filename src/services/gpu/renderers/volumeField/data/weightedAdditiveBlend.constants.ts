// Each field's march adds in scaled by the pass's blend constant (`inputs.weight`); at 1 this
// sums exactly as ADDITIVE_BLEND. Single site, so it stays here (blendStates.ts's rule).
export const WEIGHTED_ADDITIVE_BLEND: GPUBlendState = {
  color: { srcFactor: 'constant', dstFactor: 'one', operation: 'add' },
  alpha: { srcFactor: 'constant', dstFactor: 'one', operation: 'add' },
};
