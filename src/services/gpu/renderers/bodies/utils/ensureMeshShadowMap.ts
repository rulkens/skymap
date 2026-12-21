import { MESH_SHADOW_MAP_PX, MESH_SHADOW_SLOTS } from '../../../../../data/mesh/meshShadowMap';
import type { MeshBodyRenderer } from '../@types/MeshBodyRenderer';
import type { MeshShadowMap } from '../@types/MeshShadowMap';
import { MESH_SHADOW_DEPTH_FORMAT } from '../data/meshShadowDepthFormat';
import { textureSpec } from '../../../resources/textureSpec';
import { createTextureResource } from '../../../resources/createTextureResource';

/**
 * The shadow array at `mapPx` (absent: the size it has, else `MESH_SHADOW_MAP_PX`), made on
 * first use and re-made, with its views, when the size changes. Callers keep no view across
 * calls: a bind group over it is cached on the view's identity, so a new size rebinds itself.
 */
export function ensureMeshShadowMap(renderer: MeshBodyRenderer, mapPx?: number): MeshShadowMap {
  const state = renderer.resources.shadow;
  const px = mapPx ?? state.map?.mapPx ?? MESH_SHADOW_MAP_PX;
  if (state.map?.mapPx === px) return state.map;
  state.map?.texture.destroy();
  const texture = createTextureResource(
    renderer.device,
    textureSpec('meshBody-shadow-map', {
      size: [px, px, MESH_SHADOW_SLOTS],
      format: MESH_SHADOW_DEPTH_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }),
  );
  state.map = {
    mapPx: px,
    texture,
    view: texture.createView({ label: 'meshBody-shadow-map-view', dimension: '2d-array' }),
    layerViews: Array.from({ length: MESH_SHADOW_SLOTS }, (_, layer) =>
      texture.createView({
        label: `meshBody-shadow-layer-${layer}`,
        dimension: '2d',
        baseArrayLayer: layer,
        arrayLayerCount: 1,
      }),
    ),
  };
  return state.map;
}
