import type { MapLayerKind } from './MapLayerKind';
import type { MapLayersSpec } from './MapLayersSpec';

/**
 * A `MapLayersSpec` on the GPU. `placeholders` and `committed` hold the current texture per
 * kind; only `setBodyMap`, `setBodyPlaceholderMap` and `clearBodyMap` change them, and neither
 * layer ever frees the other's texture.
 */
export type BodyMapLayers = {
  readonly spec: MapLayersSpec;
  /** The renderer's `<label>.<key>`; its textures are named under it. */
  readonly label: string;
  readonly sampler: GPUSampler;
  readonly placeholders: Map<MapLayerKind, GPUTexture>;
  readonly committed: Map<MapLayerKind, GPUTexture>;
};
