import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VS from '../../../../../services/gpu/shaders/milkyWay/field/fieldSplat/vertex.wesl?static';
import FS from '../../../../../services/gpu/shaders/milkyWay/field/fieldSplat/fragment.wesl?static';

export const FIELD_SPLAT_LAYOUT = bindGroupLayoutOf([VS, FS], 0);
