/** texturedMeshPipelines — the opaque mesh pass and its two wireframe edge-class pipelines as data. */
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { SCENE_CAMERA_LAYOUT } from './sceneCameraUniform';
import wireframeFsCode from './shaders/meshWireframe/fragment.wesl?static';
import wireframeVsCode from './shaders/meshWireframe/vertex.wesl?static';
import fsCode from './shaders/texturedMesh/fragment.wesl?static';
import vsCode from './shaders/texturedMesh/vertex.wesl?static';

const POSITION_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: 12,
  attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
};

export const MESH_ASSET_LAYOUT = bindGroupLayoutSpec('scene-textured-mesh-asset', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  bufferEntry(2, GPUShaderStage.FRAGMENT, 'read-only-storage'),
]);

export function texturedMeshPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'scene-textured-mesh',
    layout: [SCENE_CAMERA_LAYOUT, MESH_ASSET_LAYOUT],
    vertex: {
      module: vsCode,
      entryPoint: 'vs',
      buffers: [
        POSITION_LAYOUT,
        {
          arrayStride: 8,
          attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x2' }],
        },
      ],
    },
    fragment: { module: fsCode, entryPoint: 'fs', targets: [{ format: targetFormat }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
  };
}

export function meshWireframePipeline(
  openEdge: 0 | 1,
  targetFormat: GPUTextureFormat,
): RenderPipelineSpec {
  return {
    label: `scene-mesh-wireframe-${openEdge === 1 ? 'open' : 'manifold'}`,
    layout: [SCENE_CAMERA_LAYOUT],
    vertex: { module: wireframeVsCode, entryPoint: 'vs', buffers: [POSITION_LAYOUT] },
    fragment: {
      module: wireframeFsCode,
      entryPoint: 'fs',
      targets: [{ format: targetFormat }],
      constants: { openEdge },
    },
    primitive: { topology: 'line-list' },
    // The lines are the triangles' own vertices, so they tie with the depth
    // just written: 'less' alone would z-fight them away.
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less-equal' },
  };
}
