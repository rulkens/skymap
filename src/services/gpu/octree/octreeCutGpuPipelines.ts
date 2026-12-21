/**
 * octreeCutGpuPipelines — the cut's three compute pipelines as data, all off one
 * explicit layout and one shader module (`cut.wesl`). The draw layout is the
 * one the star renderer's render pipelines bind the cut's lists through.
 */

import cutCode from '../shaders/octree/cut.wesl?static';
import type { ComputePipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

const CUT: ShaderSource = { label: 'octree.cut', code: cutCode };

export const STAR_CUT_COMPUTE_LAYOUT = bindGroupLayoutSpec('star-cut-compute-bgl', [
  bufferEntry(0, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(1, GPUShaderStage.COMPUTE, 'read-only-storage'),
  bufferEntry(2, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(3, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(4, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(5, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(6, GPUShaderStage.COMPUTE, 'storage'),
  bufferEntry(7, GPUShaderStage.COMPUTE, 'read-only-storage'),
]);

export const OCTREE_CUT_DRAW_LAYOUT = bindGroupLayoutSpec('star-cut-draw-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(2, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(3, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(4, GPUShaderStage.VERTEX, 'uniform'),
]);

const cutPipeline = (entryPoint: string): ComputePipelineSpec => ({
  label: `star-cut-${entryPoint}`,
  layout: [STAR_CUT_COMPUTE_LAYOUT],
  compute: { module: CUT, entryPoint },
});

export const STAR_CUT_HISTOGRAM_PIPELINE = cutPipeline('histogram');
export const STAR_CUT_PICK_THRESHOLD_PIPELINE = cutPipeline('pickThreshold');
export const STAR_CUT_EMIT_PIPELINE = cutPipeline('emit');
