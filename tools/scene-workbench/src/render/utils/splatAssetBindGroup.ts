import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { SPLAT_ASSET_DEG0_LAYOUT } from '../layouts/splatAssetDeg0Layout';
import { SPLAT_ASSET_DEG1_LAYOUT } from '../layouts/splatAssetDeg1Layout';
import type { SplatGpuAsset } from '../renderResources';

// Bind groups only hold references: the asset's dispose() destroys the buffers and the entry
// becomes unreachable with the asset.
const bindGroups = new WeakMap<SplatGpuAsset, GPUBindGroup>();

export function splatAssetBindGroup(device: GPUDevice, asset: SplatGpuAsset): GPUBindGroup {
  const cached = bindGroups.get(asset);
  if (cached) return cached;
  const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: { buffer: asset.data } }];
  if (asset.shDegree === 1) {
    if (asset.sh1 === null)
      throw new Error('splatAssetBindGroup: shDegree 1 asset has no sh1 buffer');
    entries.push({ binding: 1, resource: { buffer: asset.sh1 } });
  }
  const bindGroup = device.createBindGroup({
    label: `scene-splat-asset-deg${asset.shDegree}`,
    layout: bindGroupLayout(
      device,
      asset.shDegree === 0 ? SPLAT_ASSET_DEG0_LAYOUT : SPLAT_ASSET_DEG1_LAYOUT,
    ),
    entries,
  });
  bindGroups.set(asset, bindGroup);
  return bindGroup;
}
