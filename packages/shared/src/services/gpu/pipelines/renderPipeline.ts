import type { RenderPipelineSpec } from '../../../@types/rendering/pipelines/RenderPipelineSpec';
import { compilePipeline } from './compilePipeline';

/** The async door for jobs and tools: the cached compile of `spec`, shared with the rows that draw it. */
export function renderPipeline(
  device: GPUDevice,
  spec: RenderPipelineSpec,
): Promise<GPURenderPipeline> {
  return compilePipeline(device, spec).promise as Promise<GPURenderPipeline>;
}
