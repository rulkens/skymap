/**
 * generationPipelineSpecs — the two galaxy-generation compute pipelines as data.
 * `layout: 'auto'`, so each pipeline's bind-group layout is its own object and
 * `encodeGeneration.ts` builds a separate bind group per pipeline.
 */

import generateStarsWgsl from '../../../gpu/shaders/milkyWay/sprites/generateStars.wesl?static';
import generateDustWgsl from '../../../gpu/shaders/milkyWay/sprites/generateDust.wesl?static';
import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';

const GENERATE_STARS: ShaderSource = { label: 'galaxy:genStars', code: generateStarsWgsl };
const GENERATE_DUST: ShaderSource = { label: 'galaxy:genDust', code: generateDustWgsl };

export const GENERATE_STARS_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:genStarsPipe',
  layout: 'auto',
  compute: { module: GENERATE_STARS, entryPoint: 'cs' },
};

export const GENERATE_DUST_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:genDustPipe',
  layout: 'auto',
  compute: { module: GENERATE_DUST, entryPoint: 'cs' },
};
