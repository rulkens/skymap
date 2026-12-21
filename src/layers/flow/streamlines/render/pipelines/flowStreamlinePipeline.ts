import COMPUTE from '../../../../../services/gpu/shaders/flow/compute.wesl?static';
import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import { FLOW_COMPUTE_LAYOUT } from '../layouts/flowComputeLayout';

export const FLOW_STREAMLINE_PIPELINE: ComputePipelineSpec = {
  label: 'flow-streamline',
  layout: [FLOW_COMPUTE_LAYOUT],
  compute: { module: COMPUTE, entryPoint: 'streamline' },
};
