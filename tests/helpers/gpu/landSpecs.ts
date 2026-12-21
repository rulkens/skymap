/**
 * landSpecs: compiles render and compute specs together on a fake device, as the
 * frame executor does before a row draws; `compiled` covers render specs only.
 */

import type { PipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/PipelineSpec';
import { computePipeline } from '../../../packages/shared/src/services/gpu/pipelines/computePipeline';
import { renderPipeline } from '../../../packages/shared/src/services/gpu/pipelines/renderPipeline';

export async function landSpecs(device: GPUDevice, specs: readonly PipelineSpec[]): Promise<void> {
  await Promise.all(
    specs.map((spec) =>
      'compute' in spec ? computePipeline(device, spec) : renderPipeline(device, spec),
    ),
  );
}
