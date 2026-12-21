/** outlineOverlayPipelines — the ring's edge-line and corner-handle pipelines as data. */
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { SCENE_CAMERA_LAYOUT } from './sceneCameraUniform';
import fsCode from './shaders/outlineOverlay/fragment.wesl?static';
import vsCode from './shaders/outlineOverlay/vertex.wesl?static';

export function outlineOverlayPipeline(
  name: 'edge' | 'handle',
  topology: GPUPrimitiveTopology,
  buffer: GPUVertexBufferLayout,
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label: `scene-outline-overlay-${name}`,
    layout: [SCENE_CAMERA_LAYOUT],
    vertex: {
      module: vsCode,
      entryPoint: name === 'edge' ? 'vsEdge' : 'vsHandle',
      buffers: [buffer],
    },
    fragment: {
      module: fsCode,
      entryPoint: name === 'edge' ? 'fsEdge' : 'fsHandle',
      targets: [{ format: targetFormat }],
    },
    primitive: { topology },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'always' },
  };
}
