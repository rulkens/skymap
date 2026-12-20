/**
 * createGenerationPipelines — links the two galaxy-generation compute
 * shaders (`generateStars.wesl`, `generateDust.wesl`) into GPU pipelines.
 * Both import `milkyWay/sprites/generate.wesl`'s shared bindings via WESL's
 * `package::` syntax; `?static` (see `vite.config.ts`) resolves that graph
 * at build time into one flat WGSL string per entry point.
 *
 * `layout: 'auto'` derives each pipeline's bind-group layout from its own
 * shader — the two layouts are NOT interchangeable even though both shaders
 * declare identical `@group(0)` bindings; `encodeGeneration.ts` builds a
 * separate bind group per pipeline for that reason.
 */
import type { GenerationPipelines } from '../../../../@types/galaxy/GenerationPipelines';
import { computePipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/computePipeline';
import { GENERATE_DUST_PIPELINE, GENERATE_STARS_PIPELINE } from './generationPipelineSpecs';

export async function createGenerationPipelines(device: GPUDevice): Promise<GenerationPipelines> {
  const [stars, dust] = await Promise.all([
    computePipeline(device, GENERATE_STARS_PIPELINE),
    computePipeline(device, GENERATE_DUST_PIPELINE),
  ]);
  return { stars, dust };
}
