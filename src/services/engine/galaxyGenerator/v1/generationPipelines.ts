/**
 * generationPipelines — the two galaxy-generation compute pipelines as data.
 * Both shaders declare the same `@group(0)` (in `milkyWay/sprites/generate.wesl`),
 * so they share one explicit layout and one bind-group shape.
 */

import GENERATE_STARS from '../../../gpu/shaders/milkyWay/sprites/generateStars.wesl?static';
import GENERATE_DUST from '../../../gpu/shaders/milkyWay/sprites/generateDust.wesl?static';
import { bindGroupLayoutOf } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';

export const GENERATION_LAYOUT = bindGroupLayoutOf([GENERATE_STARS, GENERATE_DUST], 0);

export const GENERATE_STARS_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:genStarsPipe',
  layout: [GENERATION_LAYOUT],
  compute: { module: GENERATE_STARS, entryPoint: 'cs' },
};

export const GENERATE_DUST_PIPELINE: ComputePipelineSpec = {
  label: 'galaxy:genDustPipe',
  layout: [GENERATION_LAYOUT],
  compute: { module: GENERATE_DUST, entryPoint: 'cs' },
};
