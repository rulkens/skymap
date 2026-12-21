import type { MeshShadowLayer } from '../../../../../@types/rendering/MeshShadowLayer';
import type { MeshShadowMap } from './MeshShadowMap';

/**
 * What the shadow array holds. `map` is made on first use and again at a new `mapPx`, so every
 * view and bind group over it is re-made with it. `layers` is each layer's holder, null when
 * free; `ranked` the held ones nearest the camera first, the order ground casters are taken in.
 */
export type MeshShadowState = {
  map: MeshShadowMap | null;
  layers: (MeshShadowLayer | null)[];
  ranked: readonly MeshShadowLayer[];
};
