import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustCdfScan.wesl?static';

/** Only the ring-scan kernel reads the map and the envelope; fold and apply bind subsets of the shared binding numbers. */
export const RING_SCAN_LAYOUT = bindGroupLayoutOf(
  SHADER,
  0,
  {
    // 32-bit float: not filterable, read by textureLoad only.
    ismMapTex: { sampleType: 'unfilterable-float' },
  },
  { entry: 'csRingScan' },
);
