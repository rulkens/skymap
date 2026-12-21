import type { MapLayersSpec } from '../../../@types/rendering/resources/MapLayersSpec';

export function mapLayers(
  label: string,
  rest: Omit<MapLayersSpec, 'kind' | 'label'>,
): MapLayersSpec {
  return { kind: 'mapLayers', label, ...rest };
}
