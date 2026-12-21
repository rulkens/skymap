import { bindGroup } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { MESH_ASSET_LAYOUT } from '../layouts/meshAssetLayout';
import type { MeshGpuAsset } from '../renderResources';

export function meshAssetBindGroup(
  device: GPUDevice,
  sampler: GPUSampler,
  asset: MeshGpuAsset,
): GPUBindGroup {
  // The mask is part of the key: `writeMeshMask` swaps the buffer to grow it, and the new
  // buffer must get a new group.
  return bindGroup(device, MESH_ASSET_LAYOUT, {
    atlas: asset.texture,
    samp: sampler,
    maskPolygon: asset.mask,
  });
}
