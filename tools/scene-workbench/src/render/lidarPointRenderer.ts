/**
 * createLidarPointRenderer — the point clouds as opaque screen-facing quads
 * (shaders/lidarPoint/), one instance per `points.bin` record, no CPU copy of the
 * downloaded records.
 *
 * Opaque + depth-tested is what buys the missing sort: nearest wins per pixel
 * whatever order the assets draw in.
 */
import type { GpuContext } from '../../../../packages/shared/src/@types/rendering/GpuContext';
import { renderPipeline } from '../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import type { LidarGpuAsset } from './renderResources';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { POINTS_RECORD_BYTES } from '../../../scene-recon/pack/pointCloudFormat';
import { SCENE_CAMERA_LAYOUT } from './sceneCameraUniform';
import fsCode from './shaders/lidarPoint/fragment.wesl?static';
import vsCode from './shaders/lidarPoint/vertex.wesl?static';

const VERTICES_PER_POINT = 6; // lidarPoint/vertex.wesl's two-triangle quad

function lidarPointPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'scene-lidar-point',
    layout: [SCENE_CAMERA_LAYOUT],
    vertex: {
      module: vsCode,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: POINTS_RECORD_BYTES,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' },
            { shaderLocation: 1, offset: 12, format: 'unorm8x4' },
          ],
        },
      ],
    },
    fragment: { module: fsCode, entryPoint: 'fs', targets: [{ format: targetFormat }] },
    primitive: { topology: 'triangle-list' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
  };
}

export type LidarPointRenderer = {
  draw(pass: GPURenderPassEncoder, assets: readonly LidarGpuAsset[]): void;
};

export async function createLidarPointRenderer(
  gpu: GpuContext,
  targetFormat: GPUTextureFormat,
): Promise<LidarPointRenderer> {
  const pipeline = await renderPipeline(gpu.device, lidarPointPipeline(targetFormat));

  return {
    draw(pass, assets): void {
      pass.setPipeline(pipeline);
      for (const asset of assets) {
        pass.setVertexBuffer(0, asset.vertexBuffer);
        pass.draw(VERTICES_PER_POINT, asset.pointCount);
      }
    },
  };
}
