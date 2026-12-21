import type { ComputePipelineSpec } from '../../../@types/rendering/pipelines/ComputePipelineSpec';
import { compilePipeline } from './compilePipeline';

/** The compiled compute pipeline for a dispatch; throws when not ready, which means the row did not declare it. */
export function computePipelineOf(
  device: GPUDevice,
  spec: ComputePipelineSpec,
): GPUComputePipeline {
  const { value } = compilePipeline(device, spec);
  if (!value)
    throw new Error(`pipeline '${spec.label}' used before ready: the row must declare it`);
  return value as GPUComputePipeline;
}
