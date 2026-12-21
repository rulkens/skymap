import type { Ready } from '../../../../../src/@types/rendering/Ready';
import type { LidarPointDef } from '../../../@types/LidarPointDef';
import type { LidarGpuAsset } from '../renderResources';

const VERTICES_PER_POINT = 6; // lidarPoint/vertex.wesl's two-triangle quad

export function drawLidarPoints(
  pass: GPURenderPassEncoder,
  lidar: Ready<LidarPointDef>,
  assets: readonly LidarGpuAsset[],
): void {
  pass.setPipeline(lidar.pipelines.points);
  for (const asset of assets) {
    pass.setVertexBuffer(0, asset.vertexBuffer);
    pass.draw(VERTICES_PER_POINT, asset.pointCount);
  }
}
