import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import STAR_GRAIN_BAKE from '../../../../../../services/gpu/shaders/milkyWay/field/starGrainBake.wesl?static';
import { STAR_GRAIN_POINTS_LAYOUT } from '../layouts/starGrainPointsLayout';

export const starGrainPointsPipeline: ComputePipelineSpec = {
  label: 'galaxy:starGrainPointsPipe',
  layout: [STAR_GRAIN_POINTS_LAYOUT],
  compute: { module: STAR_GRAIN_BAKE, entryPoint: 'cs' },
};
