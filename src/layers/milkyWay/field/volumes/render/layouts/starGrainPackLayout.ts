import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import STAR_GRAIN_MIPS from '../../../../../../services/gpu/shaders/milkyWay/field/starGrainMips.wesl?static';

export const STAR_GRAIN_PACK_LAYOUT = bindGroupLayoutOf(
  STAR_GRAIN_MIPS,
  0,
  {
    // 32-bit float: not filterable, read by textureLoad only.
    src: { sampleType: 'unfilterable-float' },
    meanTexel: { sampleType: 'unfilterable-float' },
  },
  { entry: 'pack' },
);
