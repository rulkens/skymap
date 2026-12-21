import type { PipelineSpec } from '../../../@types/rendering/pipelines/PipelineSpec';
import { pipelineReady } from './pipelineReady';

/** Whether every spec is ready; asks all of them, so each starts compiling at once rather than one per frame. `undefined` (a row not yet declaring) is ready. */
export function allPipelinesReady(
  device: GPUDevice,
  specs: readonly PipelineSpec[] | undefined,
): boolean {
  if (specs === undefined) return true;
  return specs.map((spec) => pipelineReady(device, spec)).every(Boolean);
}
