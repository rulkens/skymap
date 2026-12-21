import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SceneTargetOptions } from '../../../@types/SceneTargetOptions';
import { SCENE_CAMERA_LAYOUT } from '../layouts/sceneCameraLayout';
import { OUTLINE_EDGE_VERTEX_LAYOUT } from '../layouts/outlineEdgeVertexLayout';
import { OUTLINE_HANDLE_VERTEX_LAYOUT } from '../layouts/outlineHandleVertexLayout';
import fsCode from '../shaders/outlineOverlay/fragment.wesl?static';
import vsCode from '../shaders/outlineOverlay/vertex.wesl?static';

/** The ring's edge line list or its corner handles; depth 'always' and never written, so it draws after every scene pass. */
export function outlineOverlayPipeline(
  name: 'edge' | 'handle',
  opts: SceneTargetOptions,
): RenderPipelineSpec {
  return {
    label: `scene-outline-overlay-${name}`,
    layout: [SCENE_CAMERA_LAYOUT],
    vertex: {
      module: vsCode,
      entryPoint: name === 'edge' ? 'vsEdge' : 'vsHandle',
      buffers: name === 'edge' ? OUTLINE_EDGE_VERTEX_LAYOUT : OUTLINE_HANDLE_VERTEX_LAYOUT,
    },
    fragment: {
      module: fsCode,
      entryPoint: name === 'edge' ? 'fsEdge' : 'fsHandle',
      targets: [{ format: opts.targetFormat }],
    },
    primitive: { topology: name === 'edge' ? 'line-list' : 'triangle-list' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'always' },
  };
}
