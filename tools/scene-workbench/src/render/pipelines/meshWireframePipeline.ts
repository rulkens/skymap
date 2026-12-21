import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SceneTargetOptions } from '../../../@types/SceneTargetOptions';
import { SCENE_CAMERA_LAYOUT } from '../layouts/sceneCameraLayout';
import { MESH_POSITION_VERTEX_LAYOUT } from '../layouts/meshPositionVertexLayout';
import wireframeFsCode from '../shaders/meshWireframe/fragment.wesl?static';
import wireframeVsCode from '../shaders/meshWireframe/vertex.wesl?static';

/** One edge class (manifold, or open) off one fragment module with an override constant. */
export function meshWireframePipeline(
  openEdge: 0 | 1,
  opts: SceneTargetOptions,
): RenderPipelineSpec {
  return {
    label: `scene-mesh-wireframe-${openEdge === 1 ? 'open' : 'manifold'}`,
    layout: [SCENE_CAMERA_LAYOUT],
    vertex: { module: wireframeVsCode, entryPoint: 'vs', buffers: [MESH_POSITION_VERTEX_LAYOUT] },
    fragment: {
      module: wireframeFsCode,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat }],
      constants: { openEdge },
    },
    primitive: { topology: 'line-list' },
    // The lines are the triangles' own vertices, so they tie with the depth just written: 'less'
    // alone would z-fight them away.
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less-equal' },
  };
}
