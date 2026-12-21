import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import STAR_GRAIN_MIPS from '../../../../../../services/gpu/shaders/milkyWay/field/starGrainMips.wesl?static';
import { STAR_GRAIN_PACK_LAYOUT } from '../layouts/starGrainPackLayout';

export const starGrainPackPipeline: ComputePipelineSpec = {
  label: 'galaxy:starGrainPackPipe',
  layout: [STAR_GRAIN_PACK_LAYOUT],
  compute: { module: STAR_GRAIN_MIPS, entryPoint: 'pack' },
};
