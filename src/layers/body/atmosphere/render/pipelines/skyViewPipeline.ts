import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SKY_VIEW from '../../../../../services/gpu/shaders/atmosphere/skyViewLut.wesl?static';
import { SKY_VIEW_LAYOUT } from '../layouts/skyViewLayout';

export function skyViewPipeline(): ComputePipelineSpec {
  return {
    label: 'atmosphere-skyview-pipeline',
    layout: [SKY_VIEW_LAYOUT],
    compute: { module: SKY_VIEW, entryPoint: 'cs' },
  };
}
