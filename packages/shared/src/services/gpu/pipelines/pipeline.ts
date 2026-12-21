import type { RenderPipelineSpec } from '../../../@types/rendering/pipelines/RenderPipelineSpec';
import { compilePipeline } from './compilePipeline';

/** The compiled render pipeline for a draw; throws when not ready, which means the row did not declare it. */
export function pipeline(device: GPUDevice, spec: RenderPipelineSpec): GPURenderPipeline {
  const { value } = compilePipeline(device, spec);
  if (!value)
    throw new Error(`pipeline '${spec.label}' used before ready: the row must declare it`);
  return value as GPURenderPipeline;
}
