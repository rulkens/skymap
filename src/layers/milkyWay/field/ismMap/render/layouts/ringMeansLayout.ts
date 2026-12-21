import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ringReduce.wesl?static';

/** Each ring-reduce kernel owns a disjoint binding range of the one module, so each entry gets its own layout. */
export const RING_MEANS_LAYOUT = bindGroupLayoutOf(
  SHADER,
  0,
  {
    // 32-bit float: not filterable, read by textureLoad only.
    ismMapTex: { sampleType: 'unfilterable-float' },
  },
  { entry: 'csRingMeans' },
);
