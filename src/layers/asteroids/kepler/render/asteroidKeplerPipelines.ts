/** asteroidKeplerPipelines — the Kepler solve compute pipeline as data. */

import computeCode from '../../../../services/gpu/shaders/asteroids/kepler/compute.wesl?static';
import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';

const COMPUTE: ShaderSource = { label: 'asteroidKepler.compute', code: computeCode };

export const ASTEROID_KEPLER_PIPELINE: ComputePipelineSpec = {
  label: 'asteroid-kepler-pipeline',
  layout: 'auto',
  compute: { module: COMPUTE, entryPoint: 'main' },
};
