import { bindGroup } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { SPLAT_ASSET_DEG0_LAYOUT } from '../layouts/splatAssetDeg0Layout';
import { SPLAT_ASSET_DEG1_LAYOUT } from '../layouts/splatAssetDeg1Layout';
import type { SplatGpuAsset } from '../renderResources';

export function splatAssetBindGroup(device: GPUDevice, asset: SplatGpuAsset): GPUBindGroup {
  if (asset.shDegree === 0) return bindGroup(device, SPLAT_ASSET_DEG0_LAYOUT, { data: asset.data });
  if (asset.sh1 === null)
    throw new Error('splatAssetBindGroup: shDegree 1 asset has no sh1 buffer');
  return bindGroup(device, SPLAT_ASSET_DEG1_LAYOUT, { data: asset.data, sh1: asset.sh1 });
}
