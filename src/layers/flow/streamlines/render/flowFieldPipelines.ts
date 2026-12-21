/**
 * flowFieldPipelines — the flow layer's three compute pipelines and its ribbon
 * pipeline as data. The compute trio shares one explicit layout (never 'auto'):
 * one bind group drives all three.
 */

import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import flowComputeWgsl from '../../../../services/gpu/shaders/flow/compute.wesl?static';
import flowVertexWgsl from '../../../../services/gpu/shaders/flow/vertex.wesl?static';
import flowFragmentWgsl from '../../../../services/gpu/shaders/flow/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const COMPUTE: ShaderSource = { label: 'flow.compute', code: flowComputeWgsl };
const VERTEX: ShaderSource = { label: 'flow.vertex', code: flowVertexWgsl };
const FRAGMENT: ShaderSource = { label: 'flow.fragment', code: flowFragmentWgsl };

// Visibility COMPUTE on every entry; bindings mirror flow/compute.wesl @group(0).
export const FLOW_COMPUTE_LAYOUT = bindGroupLayoutSpec('flow-compute-bgl', [
  bufferEntry(0, GPUShaderStage.COMPUTE, 'storage'),
  {
    binding: 1,
    visibility: GPUShaderStage.COMPUTE,
    texture: { sampleType: 'float', viewDimension: '3d' },
  },
  { binding: 2, visibility: GPUShaderStage.COMPUTE, sampler: { type: 'filtering' } },
  bufferEntry(3, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(4, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(5, GPUShaderStage.COMPUTE, 'storage'),
]);

// Cam is referenced only from the vertex stage (intensity folded there), so
// every entry is VERTEX-only; see the flow/vertex.wesl module header.
export const FLOW_RENDER_LAYOUT = bindGroupLayoutSpec('flow-render-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(2, GPUShaderStage.VERTEX, 'read-only-storage'),
]);

export const FLOW_SEED_PIPELINE: ComputePipelineSpec = {
  label: 'flow-seed',
  layout: [FLOW_COMPUTE_LAYOUT],
  compute: { module: COMPUTE, entryPoint: 'seed' },
};

export const FLOW_ADVECT_PIPELINE: ComputePipelineSpec = {
  label: 'flow-advect',
  layout: [FLOW_COMPUTE_LAYOUT],
  compute: { module: COMPUTE, entryPoint: 'advect' },
};

export const FLOW_STREAMLINE_PIPELINE: ComputePipelineSpec = {
  label: 'flow-streamline',
  layout: [FLOW_COMPUTE_LAYOUT],
  compute: { module: COMPUTE, entryPoint: 'streamline' },
};

export function flowRibbonPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'flow-render',
    layout: [FLOW_RENDER_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vsTrail' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fsTrail',
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-strip' },
  };
}
