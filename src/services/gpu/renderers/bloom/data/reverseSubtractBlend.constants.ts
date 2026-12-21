// dst - src: band's coarse draw takes the blurred level off the fine one.
export const REVERSE_SUBTRACT_BLEND: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one', operation: 'reverse-subtract' },
  alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'reverse-subtract' },
};
