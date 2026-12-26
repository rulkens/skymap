import { textureView } from '../../../../../services/gpu/resources/textureView';

/** One mip level of the bake's scratch as a single-level view: a storage binding takes nothing wider. Stable per level, so a bind group is reused. */
export function starGrainLevelView(levels: GPUTexture, mip: number): GPUTextureView {
  return textureView(levels, { baseMipLevel: mip, mipLevelCount: 1 });
}
