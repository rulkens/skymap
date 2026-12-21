/** asteroidPointPipelines — the dot and pick pipelines as data; they share one bind-group layout. */

import vsCode from '../../../../services/gpu/shaders/asteroids/points/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/asteroids/points/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { NEAR0, SLAB_REVERSED_Z } from '../../../../services/engine/frame/slabs';
import { pickDepthFormat } from '../../../../services/engine/frame/pickProgram';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'asteroidPoints.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'asteroidPoints.fragment', code: fsCode };

export const ASTEROID_POINTS_LAYOUT = bindGroupLayoutSpec('asteroid-points-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.VERTEX, texture: { sampleType: 'depth' } },
  bufferEntry(2, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(3, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(4, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(5, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(6, GPUShaderStage.VERTEX, 'read-only-storage'),
]);

export function asteroidPointPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'asteroid-points-pipeline',
    layout: [ASTEROID_POINTS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    // No depthStencil: the hdr target has no depth attachment.
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}

export const ASTEROID_POINT_PICK_PIPELINE: RenderPipelineSpec = {
  label: 'asteroid-points-pick-pipeline',
  layout: [ASTEROID_POINTS_LAYOUT],
  vertex: { module: VERTEX, entryPoint: 'vsPick' },
  fragment: { module: FRAGMENT, entryPoint: 'fsPick', targets: [{ format: 'r32uint' }] },
  primitive: { topology: 'triangle-list', cullMode: 'none' },
  depthStencil: {
    format: pickDepthFormat(NEAR0),
    depthWriteEnabled: true,
    depthCompare: resolveDepthCompare('nearer', SLAB_REVERSED_Z[NEAR0]!),
  },
};
