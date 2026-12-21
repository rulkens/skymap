import type { MapLayersSpec } from '../../../@types/rendering/resources/MapLayersSpec';

/**
 * A body's map textures, a placeholder layer under a committed one per kind, with the bind group
 * layout and sampler they bind through. Pick it over several `textureSpec`s when maps arrive one at
 * a time over the network. Only `setBodyMap`, `setBodyPlaceholderMap` and `clearBodyMap` change it.
 */
export function mapLayers(
  label: string,
  rest: Omit<MapLayersSpec, 'kind' | 'label'>,
): MapLayersSpec {
  return { kind: 'mapLayers', label, ...rest };
}
