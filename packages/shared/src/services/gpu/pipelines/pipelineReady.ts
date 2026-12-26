import type { PipelineSpec } from '../../../@types/rendering/pipelines/PipelineSpec';
import { compilePipeline } from './compilePipeline';

/** Whether `spec` has compiled on `device`; the first call starts the compile. A failed compile stays false. */
export function pipelineReady(device: GPUDevice, spec: PipelineSpec): boolean {
  return compilePipeline(device, spec).value !== null;
}
