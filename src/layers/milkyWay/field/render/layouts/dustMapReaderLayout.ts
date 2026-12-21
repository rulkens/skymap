import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/dustPresent/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/dustPresent/fragment.wesl?static';
import DUSTTRANSMIT_VS from '../../../../../services/gpu/shaders/milkyWay/field/dustTransmit/vertex.wesl?static';
import DUSTTRANSMIT_FS from '../../../../../services/gpu/shaders/milkyWay/field/dustTransmit/fragment.wesl?static';

export const DUST_MAP_READER_LAYOUT = bindGroupLayoutOf(
  [VS, FS, DUSTTRANSMIT_VS, DUSTTRANSMIT_FS],
  0,
  {
    // 32-bit float: not filterable, read by textureLoad only.
    dustMapTex: { sampleType: 'unfilterable-float' },
  },
);
