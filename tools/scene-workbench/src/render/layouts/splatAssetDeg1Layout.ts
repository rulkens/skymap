import { bindGroupLayoutOf } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../shaders/splat/vertex.wesl?static';

export const SPLAT_ASSET_DEG1_LAYOUT = bindGroupLayoutOf(VERTEX, 1, {}, { entry: 'vs_deg1' });
