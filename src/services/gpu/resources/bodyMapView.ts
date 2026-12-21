import type { TextureKind } from '../../../@types/data/TextureKind';
import type { BodyMapLayers } from '../../../@types/rendering/resources/BodyMapLayers';

/**
 * A fresh view of `kind`'s current layer, for a renderer sharing the map (surface tiles).
 * `layers` stays the owner: never destroy the view's texture.
 */
export function bodyMapView(layers: BodyMapLayers, kind: TextureKind): GPUTextureView {
  return (layers.committed.get(kind) ?? layers.placeholders.get(kind)!).createView();
}
