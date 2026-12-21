/** satellitePointPipelines — the dot and pick pipelines as data; they share one bind-group layout and instance layout. */

import vsCode from '../../../../services/gpu/shaders/satellites/points/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/satellites/points/fragment.wesl?static';
import pickCode from '../../../../services/gpu/shaders/satellites/points/pick.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { NEAR0, SLAB_REVERSED_Z } from '../../../../services/engine/frame/slabs';
import { pickDepthFormat } from '../../../../services/engine/frame/pickProgram';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'satellitePoints.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'satellitePoints.fragment', code: fsCode };
const PICK: ShaderSource = { label: 'satellitePoints.pick', code: pickCode };

/** One instance record: posKm and velKmS (3 floats each), then catalog index, class, profile (u32). */
export const SATELLITE_INSTANCE_STRIDE = 36;
export const SATELLITE_INSTANCE_ATTRIBUTES: readonly GPUVertexAttribute[] = [
  { shaderLocation: 0, offset: 0, format: 'float32x3' },
  { shaderLocation: 1, offset: 12, format: 'float32x3' },
  { shaderLocation: 2, offset: 24, format: 'uint32' },
  { shaderLocation: 3, offset: 28, format: 'uint32' },
  { shaderLocation: 4, offset: 32, format: 'uint32' },
];

export const SATELLITE_POINTS_LAYOUT = bindGroupLayoutSpec('satellite-points-bgl', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
  bufferEntry(2, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(3, GPUShaderStage.VERTEX, 'uniform'),
]);

const INSTANCES: GPUVertexBufferLayout = {
  arrayStride: SATELLITE_INSTANCE_STRIDE,
  stepMode: 'instance',
  attributes: [...SATELLITE_INSTANCE_ATTRIBUTES],
};

export function satellitePointPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'satellite-points-pipeline',
    layout: [SATELLITE_POINTS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: [INSTANCES] },
    // No depthStencil: the hdr target has no depth attachment.
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}

export const SATELLITE_POINT_PICK_PIPELINE: RenderPipelineSpec = {
  label: 'satellite-points-pick-pipeline',
  layout: [SATELLITE_POINTS_LAYOUT],
  vertex: { module: PICK, entryPoint: 'vsPick', buffers: [INSTANCES] },
  fragment: { module: PICK, entryPoint: 'fsPick', targets: [{ format: 'r32uint' }] },
  primitive: { topology: 'triangle-list', cullMode: 'none' },
  depthStencil: {
    format: pickDepthFormat(NEAR0),
    depthWriteEnabled: true,
    depthCompare: resolveDepthCompare('nearer', SLAB_REVERSED_Z[NEAR0]!),
  },
};
