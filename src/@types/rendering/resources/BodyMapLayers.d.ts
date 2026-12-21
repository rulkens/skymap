import type { TextureKind } from '../../data/TextureKind';
import type { BodyMapBindGroupCache } from './BodyMapBindGroupCache';
import type { MapLayersSpec } from './MapLayersSpec';

/**
 * A `MapLayersSpec` on the GPU. `placeholders` and `committed` hold the current texture per
 * kind; only `setBodyMap`, `setBodyPlaceholderMap` and `clearBodyMap` change them, and neither
 * layer ever frees the other's texture. `bindGroup` is `bodyMapBindGroup`'s cache.
 */
export type BodyMapLayers = {
  readonly spec: MapLayersSpec;
  readonly layout: GPUBindGroupLayout;
  readonly sampler: GPUSampler;
  readonly placeholders: Map<TextureKind, GPUTexture>;
  readonly committed: Map<TextureKind, GPUTexture>;
  bindGroup: BodyMapBindGroupCache | null;
};
