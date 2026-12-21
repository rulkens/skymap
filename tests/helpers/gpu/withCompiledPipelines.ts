/**
 * withCompiledPipelines: lands every pipeline a renderer declares on the fake device, as the
 * frame executor does once its row's declaration is ready, so `draw` can fetch them.
 */

import type { PipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/PipelineSpec';
import { compilePipeline } from '../../../packages/shared/src/services/gpu/pipelines/compilePipeline';

type Declared = readonly PipelineSpec[] | Readonly<Record<string, readonly PipelineSpec[]>>;

/** A renderer declares a flat list, or one list per row that calls it. */
export async function withCompiledPipelines<R extends { readonly pipelineSpecs: Declared }>(
  device: GPUDevice,
  renderer: R,
): Promise<R> {
  const { pipelineSpecs } = renderer;
  const specs = Array.isArray(pipelineSpecs) ? pipelineSpecs : Object.values(pipelineSpecs).flat();
  await Promise.all(specs.map((spec) => compilePipeline(device, spec).promise));
  return renderer;
}
