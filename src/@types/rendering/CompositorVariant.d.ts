import type { CompositeBlend } from './CompositeBlend';

/** One compiled compositor pipeline: the blend, dst format and film look baked into it. */
export type CompositorVariant = {
  readonly blend: CompositeBlend;
  readonly format: GPUTextureFormat;
  readonly film: boolean;
};
