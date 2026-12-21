import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';

export const STAR_RECORDS_LAYOUT = bindGroupLayoutOf(VERTEX, 2);
