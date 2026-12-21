import type { BindGroupLayoutSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import type { TextureKind } from '../../data/TextureKind';
import type { MapLayerRow } from './MapLayerRow';
import type { SamplerSpec } from './SamplerSpec';

/**
 * A body's texture maps, two layers per kind (a placeholder under a committed map). The
 * bind group `layout` must be: binding 0 the uniform buffer, binding 1 `sampler`, then one
 * texture per `maps` row at its `binding`.
 */
export type MapLayersSpec = {
  readonly kind: 'mapLayers';
  readonly label: string;
  readonly maps: Readonly<Partial<Record<TextureKind, MapLayerRow>>>;
  readonly layout: BindGroupLayoutSpec;
  readonly sampler: SamplerSpec;
};
