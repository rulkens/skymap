import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import MULTI_SCATTER from '../../../../../services/gpu/shaders/atmosphere/multiScatterLut.wesl?static';
import { MULTI_SCATTER_LAYOUT } from '../layouts/multiScatterLayout';

export function multiScatterPipeline(): ComputePipelineSpec {
  return {
    label: 'atmosphere-multiscatter-pipeline',
    layout: [MULTI_SCATTER_LAYOUT],
    compute: { module: MULTI_SCATTER, entryPoint: 'cs' },
  };
}
