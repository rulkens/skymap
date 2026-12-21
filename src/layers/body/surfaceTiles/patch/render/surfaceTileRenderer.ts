import type { SurfaceTileRenderer } from '../@types/SurfaceTileRenderer';
import type { SurfaceTileRendererOptions } from '../@types/SurfaceTileRendererOptions';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { bufferSlot } from '../../../../../services/gpu/resources/bufferSlot';
import { meshBuffers } from '../../../../../services/gpu/resources/meshBuffers';
import { scratch } from '../../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../../services/gpu/resources/uniformBuffer';
import { MESH_SHADOW_CASTERS_BYTES } from '../../../../../data/mesh/meshShadowCastersLayout';
import { SURFACE_TILE_MESH_RESOLUTION } from '../../format/data/surfaceTileParams';
import { PATCH_INSTANCE } from '../data/patchInstance.constants';
import { SURFACE_TILE_MESH_SHADOW_SAMPLER } from './samplers/surfaceTileMeshShadowSampler';
import { SURFACE_TILE_INITIAL_PATCH_CAPACITY } from '../data/surfaceTileInitialPatchCapacity.constants';
import {
  SURFACE_TILE_ATLAS_SAMPLER,
  SURFACE_TILE_BASE_SAMPLER,
} from './samplers/surfaceTileSamplers';
import { SURFACE_TILE_HORIZON_STAND_IN } from './textures/surfaceTileHorizonStandInTexture';
import { SURFACE_TILE_MESH_SHADOW_STAND_IN } from './textures/surfaceTileMeshShadowStandInTexture';
import { SURFACE_TILE_UNIFORMS } from './uniforms/surfaceTileUniforms';
import { surfacePatchIndices } from '../subsystems/surfacePatchIndices';
import { surfaceTilePipeline } from './pipelines/surfaceTilePipeline';

/**
 * surfaceTileRenderer: one instanced indexed draw of the resident virtual-texture surface patches
 * (`cutSurfaceTiles`'s cut) over the base globe: one shared template index buffer, one
 * 112-byte `PatchInstance` per patch, all geometry derived in `vertex.wesl`. It owns neither the
 * tile atlas nor any effect map: both arrive on every draw. One pipeline per effects variant and
 * cull, all compiled on the first frame the row is enabled, none drawing while they compile (the
 * globe beneath covers the gap, so an Earth-fragment compile never sits on a cold start).
 */
export function createSurfaceTileRenderer(
  device: GPUDevice,
  opts: SurfaceTileRendererOptions,
): SurfaceTileRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'surfaceTile',
      pipelines: {
        bareBack: surfaceTilePipeline({ ...opts, variant: 'bare', cullMode: 'back' }),
        bareFront: surfaceTilePipeline({ ...opts, variant: 'bare', cullMode: 'front' }),
        earthBack: surfaceTilePipeline({ ...opts, variant: 'earth', cullMode: 'back' }),
        earthFront: surfaceTilePipeline({ ...opts, variant: 'earth', cullMode: 'front' }),
      },
      resources: {
        uniforms: uniformBuffer('surface-tile-uniform-buffer', SURFACE_TILE_UNIFORMS.size),
        patches: bufferSlot(
          'surface-tile-patch-instances',
          GPUBufferUsage.STORAGE,
          SURFACE_TILE_INITIAL_PATCH_CAPACITY * PATCH_INSTANCE.size,
        ),
        // Indices only: every vertex is derived from `vertex_index` and the patch record.
        indices: meshBuffers('surface-tile', [], surfacePatchIndices(SURFACE_TILE_MESH_RESOLUTION)),
        baseSampler: SURFACE_TILE_BASE_SAMPLER,
        atlasSampler: SURFACE_TILE_ATLAS_SAMPLER,
        horizonStandIn: SURFACE_TILE_HORIZON_STAND_IN,
        meshShadowCasters: uniformBuffer(
          'surface-tile-mesh-shadow-casters',
          MESH_SHADOW_CASTERS_BYTES,
        ),
        meshShadowSampler: SURFACE_TILE_MESH_SHADOW_SAMPLER,
        noMeshCasters: scratch('surface-tile-no-mesh-casters', {
          bytes: MESH_SHADOW_CASTERS_BYTES,
        }),
        meshShadowStandIn: SURFACE_TILE_MESH_SHADOW_STAND_IN,
      },
    }),
  );
}
