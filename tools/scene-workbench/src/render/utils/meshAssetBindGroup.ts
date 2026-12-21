import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { MESH_ASSET_LAYOUT } from '../layouts/meshAssetLayout';
import type { MeshGpuAsset } from '../renderResources';

// Keyed by the mask buffer, not the asset: `writeMeshMask` swaps the buffer to grow it, and the
// swap must rebuild the group. One mask per asset, so the key is still one-to-one.
const bindGroups = new WeakMap<GPUBuffer, GPUBindGroup>();

export function meshAssetBindGroup(
  device: GPUDevice,
  sampler: GPUSampler,
  asset: MeshGpuAsset,
): GPUBindGroup {
  const cached = bindGroups.get(asset.mask);
  if (cached) return cached;
  const bindGroup = device.createBindGroup({
    label: 'scene-textured-mesh-asset',
    layout: bindGroupLayout(device, MESH_ASSET_LAYOUT),
    entries: [
      { binding: 0, resource: asset.texture.createView() },
      { binding: 1, resource: sampler },
      { binding: 2, resource: { buffer: asset.mask } },
    ],
  });
  bindGroups.set(asset.mask, bindGroup);
  return bindGroup;
}
