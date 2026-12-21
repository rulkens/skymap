import type { ComputePipelineSpec } from '../../../@types/rendering/pipelines/ComputePipelineSpec';
import { compilePipeline } from './compilePipeline';

/** The async door for jobs and tools: the cached compile of `spec`, shared with the rows that dispatch it. */
export function computePipeline(
  device: GPUDevice,
  spec: ComputePipelineSpec,
): Promise<GPUComputePipeline> {
  return compilePipeline(device, spec).promise as Promise<GPUComputePipeline>;
}
