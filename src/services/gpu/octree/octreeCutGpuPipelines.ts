/**
 * octreeCutGpuPipelines — the cut's three compute pipelines as data, all off one
 * explicit layout and one shader module (`cut.wesl`). The draw layout is the
 * one the star renderer's render pipelines bind the cut's lists through.
 */

import cutCode from '../shaders/octree/cut.wesl?static';
import type { ComputePipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

const CUT: ShaderSource = { label: 'octree.cut', code: cutCode };

const bufferEntry = (
  binding: number,
  visibility: GPUShaderStageFlags,
  type: GPUBufferBindingType,
): GPUBindGroupLayoutEntry => ({ binding, visibility, buffer: { type } });
const computeEntry = (binding: number, type: GPUBufferBindingType) =>
  bufferEntry(binding, GPUShaderStage.COMPUTE, type);
const drawEntry = (binding: number, type: GPUBufferBindingType) =>
  bufferEntry(binding, GPUShaderStage.VERTEX, type);

export const STAR_CUT_COMPUTE_LAYOUT = bindGroupLayoutSpec('star-cut-compute-bgl', [
  computeEntry(0, 'uniform'),
  computeEntry(1, 'read-only-storage'),
  computeEntry(2, 'storage'),
  computeEntry(3, 'storage'),
  computeEntry(4, 'storage'),
  computeEntry(5, 'storage'),
  computeEntry(6, 'storage'),
  computeEntry(7, 'read-only-storage'),
]);

export const OCTREE_CUT_DRAW_LAYOUT = bindGroupLayoutSpec('star-cut-draw-bgl', [
  drawEntry(0, 'uniform'),
  drawEntry(1, 'read-only-storage'),
  drawEntry(2, 'read-only-storage'),
  drawEntry(3, 'read-only-storage'),
  drawEntry(4, 'uniform'),
]);

const cutPipeline = (entryPoint: string): ComputePipelineSpec => ({
  label: `star-cut-${entryPoint}`,
  layout: [STAR_CUT_COMPUTE_LAYOUT],
  compute: { module: CUT, entryPoint },
});

export const STAR_CUT_HISTOGRAM_PIPELINE = cutPipeline('histogram');
export const STAR_CUT_PICK_THRESHOLD_PIPELINE = cutPipeline('pickThreshold');
export const STAR_CUT_EMIT_PIPELINE = cutPipeline('emit');
