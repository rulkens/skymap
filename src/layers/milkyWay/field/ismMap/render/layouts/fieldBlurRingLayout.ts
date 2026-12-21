import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationField.wesl?static';

/** The ring blur takes no pedestal: only the entry's own variables, not the azimuth blur's. */
export const FIELD_BLUR_RING_LAYOUT = bindGroupLayoutOf(
  SHADER,
  0,
  {
    // 32-bit float: not filterable, read by textureLoad only.
    srcTex: { sampleType: 'unfilterable-float' },
  },
  { entry: 'csBlurRing' },
);
