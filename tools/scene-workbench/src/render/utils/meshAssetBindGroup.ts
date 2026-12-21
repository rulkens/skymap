import { cachedBindGroup } from '../../../../../src/services/gpu/resources/cachedBindGroup';
import { MESH_ASSET_LAYOUT } from '../layouts/meshAssetLayout';
import type { MeshGpuAsset } from '../renderResources';

export function meshAssetBindGroup(
  device: GPUDevice,
  sampler: GPUSampler,
  asset: MeshGpuAsset,
): GPUBindGroup {
  // The mask is part of the key: `writeMeshMask` swaps the buffer to grow it, and the new
  // buffer must get a new group.
  return cachedBindGroup(device, MESH_ASSET_LAYOUT, asset.texture, sampler, asset.mask);
}
