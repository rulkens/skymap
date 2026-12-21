import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapDustCdfScan.wesl?static';

export const APPLY_LAYOUT = bindGroupLayoutOf(SHADER, 0, {}, { entry: 'csApplyRingOffsets' });
