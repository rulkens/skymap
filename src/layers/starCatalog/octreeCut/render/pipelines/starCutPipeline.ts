/** One of the cut's three compute kernels, all off one explicit layout and one shader module (`cut.wesl`). */

import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { StarCutPipelineOptions } from '../../@types/StarCutPipelineOptions';
import CUT from '../../../../../services/gpu/shaders/octree/cut.wesl?static';
import { STAR_CUT_COMPUTE_LAYOUT } from '../layouts/starCutComputeLayout';

export function starCutPipeline(opts: StarCutPipelineOptions): ComputePipelineSpec {
  return {
    label: `star-cut-${opts.entryPoint}`,
    layout: [STAR_CUT_COMPUTE_LAYOUT],
    compute: { module: CUT, entryPoint: opts.entryPoint },
  };
}
