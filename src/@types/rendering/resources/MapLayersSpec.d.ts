import type { NamedBindGroupLayout } from '../../../../packages/shared/src/@types/rendering/pipelines/NamedBindGroupLayout';
import type { WeslBindingKind } from '../../../../packages/shared/src/@types/rendering/pipelines/WeslBindingKind';
import type { MapLayerKind } from './MapLayerKind';
import type { MapLayerRow } from './MapLayerRow';
import type { SamplerSpec } from './SamplerSpec';

/**
 * A body's texture maps, two layers per kind (a placeholder under a committed map). The bind group
 * `layout` must be: binding 0 the uniform buffer, binding 1 `sampler`, then one texture per `maps`
 * row at its `binding`. Only `setBodyMap`, `setBodyPlaceholderMap` and `clearBodyMap` change it.
 */
export type MapLayersSpec = {
  readonly kind: 'mapLayers';
  readonly maps: Readonly<Partial<Record<MapLayerKind, MapLayerRow>>>;
  readonly layout: NamedBindGroupLayout<{ readonly [name: string]: WeslBindingKind }>;
  readonly sampler: SamplerSpec;
};
