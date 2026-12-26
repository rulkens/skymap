import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SceneTargetOptions } from '../../../@types/SceneTargetOptions';
import { SCENE_CAMERA_LAYOUT } from '../layouts/sceneCameraLayout';
import { MESH_ASSET_LAYOUT } from '../layouts/meshAssetLayout';
import { MESH_POSITION_VERTEX_LAYOUT } from '../layouts/meshPositionVertexLayout';
import { MESH_UV_VERTEX_LAYOUT } from '../layouts/meshUvVertexLayout';
import fsCode from '../shaders/texturedMesh/fragment.wesl?static';
import vsCode from '../shaders/texturedMesh/vertex.wesl?static';

/** `cullMode: none` is deliberate: MVS triangle winding is not guaranteed consistent, so backface culling drops real surface at random. */
export function texturedMeshPipeline(opts: SceneTargetOptions): RenderPipelineSpec {
  return {
    label: 'scene-textured-mesh',
    layout: [SCENE_CAMERA_LAYOUT, MESH_ASSET_LAYOUT],
    vertex: {
      module: vsCode,
      entryPoint: 'vs',
      buffers: [MESH_POSITION_VERTEX_LAYOUT, MESH_UV_VERTEX_LAYOUT],
    },
    fragment: { module: fsCode, entryPoint: 'fs', targets: [{ format: opts.targetFormat }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
  };
}
