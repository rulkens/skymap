// The shell's two blends: one alpha channel cannot attenuate three wavelengths, so
// extinction rides a MULTIPLY draw (`dstFactor: 'src'` takes the source's own component,
// a per-channel `dst *= src`) and the in-scatter an ADD draw over the same pixels. The
// compositor reads `foreground:0` alpha as STRAIGHT alpha (the background weight), which
// the two draws together leave as a single OVER draw would.
export const MULTIPLY_BLEND: GPUBlendState = {
  color: { srcFactor: 'zero', dstFactor: 'src', operation: 'add' },
  alpha: { srcFactor: 'zero', dstFactor: 'src', operation: 'add' },
};

export const ADD_BLEND: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
  alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
};
