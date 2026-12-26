import type { MapLayerKind } from '../../../@types/rendering/resources/MapLayerKind';
import type { BodyMapLayers } from '../../../@types/rendering/resources/BodyMapLayers';

/** Free a kind's committed map (no-op if none); its placeholder binds again. */
export function clearBodyMap(layers: BodyMapLayers, kind: MapLayerKind): void {
  layers.committed.get(kind)?.destroy();
  layers.committed.delete(kind);
}
