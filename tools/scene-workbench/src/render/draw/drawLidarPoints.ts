import type { DrawFn } from '../../../../../src/@types/rendering/DrawFn';
import type { LidarPointDef } from '../../../@types/LidarPointDef';
import type { LidarGpuAsset } from '../renderResources';

const VERTICES_PER_POINT = 6; // lidarPoint/vertex.wesl's two-triangle quad

export const drawLidarPoints: DrawFn<LidarPointDef, [assets: readonly LidarGpuAsset[]]> = (
  pass,
  lidar,
  assets,
) => {
  pass.setPipeline(lidar.pipelines.points);
  for (const asset of assets) {
    pass.setVertexBuffer(0, asset.vertexBuffer);
    pass.draw(VERTICES_PER_POINT, asset.pointCount);
  }
};
