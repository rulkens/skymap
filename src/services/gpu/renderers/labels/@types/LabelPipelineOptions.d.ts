import type { LabelVariant } from '../../../../../@types/rendering/LabelVariant';

/** `labelPipeline`'s options: which occlusion the group(1) reads, glyph or leader quads, and the swap-chain format. */
export type LabelPipelineOptions = {
  readonly variant: LabelVariant;
  readonly entry: 'glyphs' | 'leaders';
  readonly targetFormat: GPUTextureFormat;
};
