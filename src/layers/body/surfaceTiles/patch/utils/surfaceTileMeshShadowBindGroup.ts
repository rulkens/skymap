import type { Ready } from '../../../../../@types/rendering/Ready';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { textureView } from '../../../../../services/gpu/resources/textureView';
import type { SurfaceTileDef } from '../@types/SurfaceTileDef';
import { SURFACE_TILE_MESH_SHADOW_LAYOUT } from '../render/layouts/surfaceTileMeshShadowLayout';

/**
 * The shadow group over `view` (null: the stand-in texture, bound while no mesh renderer exists).
 * A resized shadow array brings a new view, which makes a new group by itself.
 */
export function surfaceTileMeshShadowBindGroup(
  tiles: Ready<SurfaceTileDef>,
  view: GPUTextureView | null,
): GPUBindGroup {
  const { device, resources } = tiles;
  return bindGroup(device, SURFACE_TILE_MESH_SHADOW_LAYOUT, {
    meshCasters: resources.meshShadowCasters,
    meshShadowMap: view ?? textureView(resources.meshShadowStandIn, { dimension: '2d-array' }),
    meshShadowSampler: resources.meshShadowSampler,
  });
}
