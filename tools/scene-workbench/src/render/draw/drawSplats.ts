import type { DrawFn } from '../../../../../src/@types/rendering/DrawFn';
import type { SplatDef } from '../../../@types/SplatDef';
import type { SplatGpuAsset } from '../renderResources';
import { splatAssetBindGroup } from '../utils/splatAssetBindGroup';

const VERTICES_PER_SPLAT = 6; // splat/vertex.wesl's two-triangle quad

export const drawSplats: DrawFn<SplatDef, [assets: readonly SplatGpuAsset[]]> = (
  pass,
  splats,
  assets,
) => {
  for (const asset of assets) {
    pass.setPipeline(asset.shDegree === 0 ? splats.pipelines.deg0 : splats.pipelines.deg1);
    pass.setBindGroup(1, splatAssetBindGroup(splats.device, asset));
    pass.setVertexBuffer(0, asset.order);
    pass.draw(VERTICES_PER_SPLAT, asset.drawCount);
  }
};
