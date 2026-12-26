import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import BAKE from '../../../../../services/gpu/shaders/atmosphere/aerialPerspective/bake.wesl?static';
import { AERIAL_BAKE_LAYOUT } from '../layouts/aerialBakeLayout';

export function aerialBakePipeline(): ComputePipelineSpec {
  return {
    label: 'atmosphere-froxel-pipeline',
    layout: [AERIAL_BAKE_LAYOUT],
    compute: { module: BAKE, entryPoint: 'cs' },
  };
}
