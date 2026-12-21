/** asteroidKeplerPipeline: the Kepler solve and cull of every catalog row. */

import COMPUTE from '../../../../../services/gpu/shaders/asteroids/kepler/compute.wesl?static';
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import { ASTEROID_KEPLER_LAYOUT } from '../layouts/asteroidKeplerLayout';

export const ASTEROID_KEPLER_PIPELINE: ComputePipelineSpec = {
  label: 'asteroid-kepler-pipeline',
  layout: [ASTEROID_KEPLER_LAYOUT],
  compute: { module: COMPUTE, entryPoint: 'main' },
};
