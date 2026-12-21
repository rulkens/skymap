/**
 * createGenerationPipelines — compiles the two galaxy-generation compute
 * pipelines from `generationPipelines.ts`.
 */
import type { GenerationPipelines } from '../../../../@types/galaxy/GenerationPipelines';
import { computePipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/computePipeline';
import { GENERATE_DUST_PIPELINE, GENERATE_STARS_PIPELINE } from './generationPipelines';

export async function createGenerationPipelines(device: GPUDevice): Promise<GenerationPipelines> {
  const [stars, dust] = await Promise.all([
    computePipeline(device, GENERATE_STARS_PIPELINE),
    computePipeline(device, GENERATE_DUST_PIPELINE),
  ]);
  return { stars, dust };
}
