import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SceneTargetOptions } from '../../../@types/SceneTargetOptions';
import { SCENE_CAMERA_LAYOUT } from '../layouts/sceneCameraLayout';
import { LIDAR_POINT_VERTEX_LAYOUT } from '../layouts/lidarPointVertexLayout';
import fsCode from '../shaders/lidarPoint/fragment.wesl?static';
import vsCode from '../shaders/lidarPoint/vertex.wesl?static';

export function lidarPointPipeline(opts: SceneTargetOptions): RenderPipelineSpec {
  return {
    label: 'scene-lidar-point',
    layout: [SCENE_CAMERA_LAYOUT],
    vertex: { module: vsCode, entryPoint: 'vs', buffers: [LIDAR_POINT_VERTEX_LAYOUT] },
    fragment: { module: fsCode, entryPoint: 'fs', targets: [{ format: opts.targetFormat }] },
    primitive: { topology: 'triangle-list' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
  };
}
