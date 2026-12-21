import { cachedBindGroup } from '../../../../../src/services/gpu/resources/cachedBindGroup';
import { SPLAT_ASSET_DEG0_LAYOUT } from '../layouts/splatAssetDeg0Layout';
import { SPLAT_ASSET_DEG1_LAYOUT } from '../layouts/splatAssetDeg1Layout';
import type { SplatGpuAsset } from '../renderResources';

export function splatAssetBindGroup(device: GPUDevice, asset: SplatGpuAsset): GPUBindGroup {
  if (asset.shDegree === 0) return cachedBindGroup(device, SPLAT_ASSET_DEG0_LAYOUT, asset.data);
  if (asset.sh1 === null)
    throw new Error('splatAssetBindGroup: shDegree 1 asset has no sh1 buffer');
  return cachedBindGroup(device, SPLAT_ASSET_DEG1_LAYOUT, asset.data, asset.sh1);
}
