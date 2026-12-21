import type { CompositeBlend } from '../../../../../@types/rendering/CompositeBlend';

// Blend semantics are DATA, not branches: alpha handling is a column here, never a draw
// argument, because coverage is a property of the blend mode.
export const COMPOSITE_BLENDS: Record<
  CompositeBlend,
  { readonly blend: GPUBlendState | undefined; readonly preserveAlpha: 0 | 1 }
> = {
  // Overwrite the destination, no blending. The fragment forces alpha 1.0 (preserveAlpha 0):
  // the swap chain is premultiplied-alphaMode and the tone-map consumer relies on an opaque result.
  replace: { blend: undefined, preserveAlpha: 0 },
  // Straight-alpha Porter-Duff OVER. The fragment emits un-premultiplied colour and the blend
  // hardware applies the src-alpha coverage multiply; premultiplying in the shader too would
  // double-multiply and darken edges. Alpha composites so stacked translucent layers
  // accumulate coverage correctly (preserveAlpha 1).
  over: {
    blend: {
      color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
      alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
    },
    preserveAlpha: 1,
  },
};
