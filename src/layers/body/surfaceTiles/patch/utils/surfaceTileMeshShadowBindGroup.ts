import type { Ready } from '../../../../../@types/rendering/Ready';
import type { SurfaceTileDef } from '../@types/SurfaceTileDef';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { SURFACE_TILE_MESH_SHADOW_LAYOUT } from '../render/layouts/surfaceTileMeshShadowLayout';

/** Per casters buffer: the group built over the last shadow-array view seen. */
const groups = new WeakMap<GPUBuffer, { view: GPUTextureView; group: GPUBindGroup }>();
/** One array view of the stand-in per texture, so its identity is stable between frames. */
const standInViews = new WeakMap<GPUTexture, GPUTextureView>();

/**
 * Group 1 over `view` (null: the stand-in, bound while no mesh renderer exists), cached on the
 * array view's identity so a resized shadow array rebinds by itself.
 */
export function surfaceTileMeshShadowBindGroup(
  tiles: Ready<SurfaceTileDef>,
  view: GPUTextureView | null,
): GPUBindGroup {
  const { device, resources } = tiles;
  let bound = view ?? standInViews.get(resources.meshShadowStandIn);
  if (bound === undefined) {
    bound = resources.meshShadowStandIn.createView({ dimension: '2d-array' });
    standInViews.set(resources.meshShadowStandIn, bound);
  }
  const cached = groups.get(resources.meshShadowCasters);
  if (cached?.view === bound) return cached.group;
  const group = device.createBindGroup({
    label: 'surface-tile-mesh-shadow-bg',
    layout: bindGroupLayout(device, SURFACE_TILE_MESH_SHADOW_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: resources.meshShadowCasters } },
      { binding: 1, resource: bound },
      { binding: 2, resource: resources.meshShadowSampler },
    ],
  });
  groups.set(resources.meshShadowCasters, { view: bound, group });
  return group;
}
