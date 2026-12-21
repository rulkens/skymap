import type { Ready } from '../../../../../src/@types/rendering/Ready';
import type { SplatDef } from '../../../@types/SplatDef';
import type { SplatGpuAsset } from '../renderResources';
import { splatAssetBindGroup } from '../utils/splatAssetBindGroup';

const VERTICES_PER_SPLAT = 6; // splat/vertex.wesl's two-triangle quad

export function drawSplats(
  pass: GPURenderPassEncoder,
  splats: Ready<SplatDef>,
  assets: readonly SplatGpuAsset[],
): void {
  for (const asset of assets) {
    pass.setPipeline(asset.shDegree === 0 ? splats.pipelines.deg0 : splats.pipelines.deg1);
    pass.setBindGroup(1, splatAssetBindGroup(splats.device, asset));
    pass.setVertexBuffer(0, asset.order);
    pass.draw(VERTICES_PER_SPLAT, asset.drawCount);
  }
}
