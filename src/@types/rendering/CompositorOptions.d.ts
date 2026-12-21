import type { CompositeBlend } from './CompositeBlend';

/** The three facts one compositor pipeline bakes in; each variant is its own renderer. */
export type CompositorOptions = {
  readonly blend: CompositeBlend;
  /** Format of the colour attachment it draws into: a pass encoder cannot report its own. */
  readonly dstFormat: GPUTextureFormat;
  /** The film look's variant (`override FILM`), compiled only when the look is on. */
  readonly film: boolean;
};
