import { textureView } from '../../../resources/textureView';

/** One layer of the shadow array as a `2d` view, for the pass that renders into it. */
export function meshShadowLayerView(shadowMap: GPUTexture, layer: number): GPUTextureView {
  return textureView(shadowMap, { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 });
}
