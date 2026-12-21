import { textureView } from '../../../resources/textureView';

/** The whole shadow array as one `2d-array` view, for a draw that reads it. */
export function meshShadowMapView(shadowMap: GPUTexture): GPUTextureView {
  return textureView(shadowMap, { dimension: '2d-array' });
}
