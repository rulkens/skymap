/**
 * trivialPipelineSpec: a minimal render spec for tests of the frame gates, and
 * `compiled` to land it (or any spec) on a fake device so `pipelineReady` is true.
 */

import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { PipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/PipelineSpec';
import { compilePipeline } from '../../../packages/shared/src/services/gpu/pipelines/compilePipeline';

export function trivialPipelineSpec(label: string): RenderPipelineSpec {
  return {
    label,
    layout: [],
    vertex: { module: { label: `${label}-shader`, code: 'fn vs() {}' }, entryPoint: 'vs' },
  };
}

export async function compiled(device: GPUDevice, ...specs: PipelineSpec[]): Promise<void> {
  await Promise.all(specs.map((spec) => compilePipeline(device, spec).promise));
}
