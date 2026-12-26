import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import STAR_GRAIN_MIPS from '../../../../../../services/gpu/shaders/milkyWay/field/starGrainMips.wesl?static';
import { STAR_GRAIN_DOWNSAMPLE_LAYOUT } from '../layouts/starGrainDownsampleLayout';

export const starGrainDownsamplePipeline: ComputePipelineSpec = {
  label: 'galaxy:starGrainDownsamplePipe',
  layout: [STAR_GRAIN_DOWNSAMPLE_LAYOUT],
  compute: { module: STAR_GRAIN_MIPS, entryPoint: 'downsample' },
};
