/**
 * createLidarPointRenderer — the point clouds as opaque screen-facing quads (shaders/lidarPoint/),
 * one instance per `points.bin` record, no CPU copy of the downloaded records. Opaque and
 * depth-tested is what buys the missing sort: nearest wins per pixel whatever order the assets draw in.
 */
import type { LidarPointRenderer } from '../../@types/LidarPointRenderer';
import type { SceneTargetOptions } from '../../@types/SceneTargetOptions';
import { createRenderer } from '../../../../src/services/gpu/createRenderer';
import { rendererDef } from '../../../../src/services/gpu/rendererDef';
import { lidarPointPipeline } from './pipelines/lidarPointPipeline';

export function createLidarPointRenderer(
  device: GPUDevice,
  opts: SceneTargetOptions,
): LidarPointRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'scene-lidar-point',
      pipelines: { points: lidarPointPipeline(opts) },
      resources: {},
    }),
  );
}
