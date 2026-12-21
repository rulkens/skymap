/**
 * generationPipelineSpecs — the two galaxy-generation compute pipelines as data.
 * Both shaders declare the same `@group(0)` (in `milkyWay/sprites/generate.wesl`),
 * so they share one explicit layout and one bind-group shape.
 */

import generateStarsWgsl from '../../../gpu/shaders/milkyWay/sprites/generateStars.wesl?static';
import generateDustWgsl from '../../../gpu/shaders/milkyWay/sprites/generateDust.wesl?static';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';

const GENERATE_STARS: ShaderSource = { label: 'galaxy:genStars', code: generateStarsWgsl };
const GENERATE_DUST: ShaderSource = { label: 'galaxy:genDust', code: generateDustWgsl };

export const GENERATION_LAYOUT = bindGroupLayoutSpec('galaxy:genBGL', [
  bufferEntry(0, GPUShaderStage.COMPUTE, 'uniform'),
  bufferEntry(1, GPUShaderStage.COMPUTE, 'storage'),
]);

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
